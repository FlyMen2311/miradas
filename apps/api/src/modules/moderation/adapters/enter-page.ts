import { Body, Controller, Get, Inject, Post, Req, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { CLOCK, type Clock } from '../../../clock';
import { CONFIG, type Config } from '../../../config/env';
import type { Database } from '../../../db/database';
import { DATABASE } from '../../../db/database.module';
import { field, page, send } from '../../../pages/page';
import { take } from '../../identity/mail-limit';
import { Enter } from '../application/enter';
import { sessionCookie } from './moderation-session';

/** Ten tries in ten minutes from one connection. */
const TRIES = [{ name: 'enter-page', milliseconds: 600_000, sends: 10 }];

const enterPage = (error?: string) =>
  page(
    'Entrar',
    `<form method="post" action="/entrar">
<label for="code">Código de un uso</label>
<input class="field" id="code" name="code" inputmode="numeric" autocomplete="off" maxlength="8" required>
<label for="second">Código de tu app de autenticación</label>
<input class="field" id="second" name="second" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required>
<button>Entrar</button></form>`,
    error,
  );

/** It does not say what is behind, nor which of the two codes was wrong (research D3). */
@ApiExcludeController()
@Controller('entrar')
export class EnterPage {
  constructor(
    private readonly enter: Enter,
    @Inject(DATABASE) private readonly db: Database,
    @Inject(CONFIG) private readonly config: Config,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  @Get()
  async ask(@Res() reply: FastifyReply): Promise<void> {
    await send(reply, 200, enterPage());
  }

  @Post()
  async open(
    @Req() request: FastifyRequest,
    @Body() body: unknown,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    const { IDENTITY_HASH_KEY: key, AUTH_URL } = this.config;
    if ((await take(this.db, key, `connection:${request.ip}`, TRIES, this.clock)) > 0) {
      return send(reply, 429, enterPage('Demasiados intentos. Espera unos minutos.'));
    }
    const opened = await this.enter.open(field(body, 'code'), field(body, 'second'));
    if (!opened) {
      return send(reply, 400, enterPage('No se ha podido entrar. Pide otro código de un uso.'));
    }
    const secure = AUTH_URL.startsWith('https:');
    await reply
      .header('set-cookie', sessionCookie(opened.session, opened.seconds, secure))
      .header('cache-control', 'no-store')
      .redirect('/moderacion', 303);
  }
}
