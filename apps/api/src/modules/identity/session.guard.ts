import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { AUTH, type Auth } from './auth';

type SignedRequest = FastifyRequest & { userId?: string };

/** Lets through only a request with a live session, and remembers whose it is. */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(@Inject(AUTH) private readonly auth: Auth) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<SignedRequest>();
    const headers = new Headers();
    if (request.headers.cookie) headers.set('cookie', request.headers.cookie);
    // Not renewed here: this answer does not carry the new cookie, and the phone's would end before the session. The
    // app asks for its session each time it is opened, and that renews both.
    const session = await this.auth.api.getSession({ headers, query: { disableRefresh: true } });
    if (!session) throw new UnauthorizedException({ code: 'NO_SESSION' });
    request.userId = session.user.id;
    return true;
  }
}

/** The person asking. Every route about «me» takes who that is from the session, never from the request (FR-006). */
export const UserId = createParamDecorator((_: unknown, context: ExecutionContext) => {
  const { userId } = context.switchToHttp().getRequest<SignedRequest>();
  if (!userId) throw new UnauthorizedException({ code: 'NO_SESSION' });
  return userId;
});
