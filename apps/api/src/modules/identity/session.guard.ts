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
/**
 * Whose session it is, if it is still valid. Not renewed here: this answer does not carry the new cookie, and the
 * phone's would end before the session. The app asks for its session each time it is opened, and that renews both.
 */
export async function signedIn(auth: Auth, cookie: string | undefined): Promise<string | null> {
  if (!cookie) return null;
  const headers = new Headers({ cookie });
  const session = await auth.api.getSession({ headers, query: { disableRefresh: true } });
  return session?.user.id ?? null;
}

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(@Inject(AUTH) private readonly auth: Auth) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<SignedRequest>();
    const userId = await signedIn(this.auth, request.headers.cookie);
    if (!userId) throw new UnauthorizedException({ code: 'NO_SESSION' });
    request.userId = userId;
    return true;
  }
}

/** The person asking. Every route about «me» takes who that is from the session, never from the request (FR-006). */
export const UserId = createParamDecorator((_: unknown, context: ExecutionContext) => {
  const { userId } = context.switchToHttp().getRequest<SignedRequest>();
  if (!userId) throw new UnauthorizedException({ code: 'NO_SESSION' });
  return userId;
});
