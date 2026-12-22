import { type ArgumentsHost, Catch, type ExceptionFilter } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { Unavailable } from '../application/ports';

@Catch(Unavailable)
export class UnavailableFilter implements ExceptionFilter {
  catch(_: Unavailable, host: ArgumentsHost) {
    void host.switchToHttp().getResponse<FastifyReply>().status(503).send({ code: 'UNAVAILABLE' });
  }
}
