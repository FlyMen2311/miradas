import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { FastifyRequest } from 'fastify';
import type { Database } from '../../db/database';
import { DATABASE } from '../../db/database.module';
import { AUTH, type Auth } from './auth';
import {
  LEAST_STANDING,
  RULES,
  refusal,
  restricted,
  rulesAccepted,
  type Standing,
} from './standing';

type SignedRequest = FastifyRequest & { userId?: string; sessionId?: string };

/** Lets through only a request with a live session, of an account that may do it, and remembers whose it is. */
/**
 * Whose session it is, if it is still valid. Not renewed here: this answer does not carry the new cookie, and the
 * phone's would end before the session. The app asks for its session each time it is opened, and that renews both.
 */
export async function signedIn(auth: Auth, cookie: string | undefined): Promise<string | null> {
  return (await liveSession(auth, cookie))?.userId ?? null;
}

async function liveSession(auth: Auth, cookie: string | undefined) {
  if (!cookie) return null;
  const headers = new Headers({ cookie });
  const session = await auth.api.getSession({ headers, query: { disableRefresh: true } });
  return session && { id: session.session.id, userId: session.user.id };
}

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(DATABASE) private readonly db: Database,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<SignedRequest>();
    const session = await liveSession(this.auth, request.headers.cookie);
    if (!session) throw new UnauthorizedException({ code: 'NO_SESSION' });
    const { userId } = session;
    const standing = (await restricted(this.db, [userId])).get(userId) ?? 'good';
    const least = this.reflector.get<Standing | undefined>(LEAST_STANDING, context.getHandler());
    const code = refusal(standing, least ?? 'hidden');
    if (code) throw new ForbiddenException({ code });
    if (
      this.reflector.get<boolean | undefined>(RULES, context.getHandler()) &&
      !(await rulesAccepted(this.db, userId))
    ) {
      throw new ForbiddenException({ code: 'RULES_REQUIRED' });
    }
    request.userId = userId;
    request.sessionId = session.id;
    return true;
  }
}

/** The person asking. Every route about «me» takes who that is from the session, never from the request (FR-006). */
export const UserId = createParamDecorator((_: unknown, context: ExecutionContext) => {
  const { userId } = context.switchToHttp().getRequest<SignedRequest>();
  if (!userId) throw new UnauthorizedException({ code: 'NO_SESSION' });
  return userId;
});

/** For what belongs to the phone in the person's hand, and not to all of theirs. */
export const SessionId = createParamDecorator((_: unknown, context: ExecutionContext) => {
  const { sessionId } = context.switchToHttp().getRequest<SignedRequest>();
  if (!sessionId) throw new UnauthorizedException({ code: 'NO_SESSION' });
  return sessionId;
});
