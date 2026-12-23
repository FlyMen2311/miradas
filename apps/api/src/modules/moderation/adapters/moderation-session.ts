import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { Enter } from '../application/enter';

type ModeratorRequest = FastifyRequest & { moderator?: string };

const NAME = 'moderation';

/** Only for the pages of moderation, out of reach of scripts and of other sites. */
export const sessionCookie = (session: string, seconds: number, secure: boolean) =>
  `${NAME}=${session}; Path=/moderacion; Max-Age=${seconds}; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}`;

export const readSession = (cookies: string | undefined): string | null =>
  cookies?.match(new RegExp(`(?:^|; )${NAME}=([\\w-]+)`))?.[1] ?? null;

/** To anyone else, what any address that does not exist answers. */
export const noSuchPage = ({ method, url }: FastifyRequest) =>
  new NotFoundException(`Cannot ${method} ${url}`);

@Injectable()
export class ModeratorGuard implements CanActivate {
  constructor(private readonly enter: Enter) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<ModeratorRequest>();
    const session = readSession(request.headers.cookie);
    const moderator = session && (await this.enter.whose(session));
    if (!moderator) throw noSuchPage(request);
    request.moderator = moderator;
    return true;
  }
}

export const ModeratorId = createParamDecorator(
  (_: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<ModeratorRequest>().moderator,
);
