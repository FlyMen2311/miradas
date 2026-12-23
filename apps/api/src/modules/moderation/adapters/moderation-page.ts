import { Controller, Get, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { page, send } from '../../../pages/page';
import { Enter } from '../application/enter';
import { ModeratorGuard, readSession } from './moderation-session';

@ApiExcludeController()
@Controller('moderacion')
@UseGuards(ModeratorGuard)
export class ModerationPage {
  constructor(private readonly enter: Enter) {}

  @Get()
  async list(@Res() reply: FastifyReply): Promise<void> {
    await send(
      reply,
      200,
      page(
        'Denuncias',
        '<form method="post" action="/moderacion/salir"><button>Salir</button></form>',
      ),
    );
  }

  @Post('salir')
  async leave(@Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    const session = readSession(request.headers.cookie);
    if (session) await this.enter.leave(session);
    await reply.redirect('/entrar', 303);
  }
}
