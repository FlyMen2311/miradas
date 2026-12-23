import { Body, Controller, Get, Inject, Logger, Post, Req, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { CLOCK, type Clock } from '../../../clock';
import { CONFIG, type Config } from '../../../config/env';
import type { Database } from '../../../db/database';
import { DATABASE } from '../../../db/database.module';
import { asText, field, page, send } from '../../../pages/page';
import { take, takeMailSend } from '../../identity/mail-limit';
import { DeleteAccount } from '../application/delete-account';

const PATH = '/borrar-cuenta';
/** Twenty requests a minute from one connection, as for signing in (FR-013). */
const BY_CONNECTION = [{ name: 'delete-page', milliseconds: 60_000, sends: 20 }];

const askPage = (error?: string, email = '') =>
  page(
    'Borrar tu cuenta de Miradas',
    `<p>Se borran tu perfil, tu foto, tus respuestas, tus conversaciones y tus sesiones. No se puede deshacer.</p>
<p>Hay dos excepciones. Si alguien te ha bloqueado o denunciado, eso vale 1 año más por si vuelves con el mismo correo: guardamos una huella cifrada, sin tu nombre ni tu correo, y lo que diga la denuncia. Y los mensajes que has intercambiado se guardan ocultos 7 días, solo por si te denuncian; después se borran.</p>
<p>Escribe el correo de tu cuenta y te enviaremos un código para confirmar que es tuya.</p>
<form method="post" action="${PATH}/codigo">
<label for="email">Correo</label>
<input class="field" id="email" name="email" type="email" autocomplete="email" maxlength="254" required value="${asText(email)}">
<button>Enviarme el código</button></form>
<h2>Si entraste con Apple y ocultaste tu correo</h2>
<p>Usa la dirección que Apple creó para Miradas: termina en @privaterelay.appleid.com y está en los ajustes de tu iPhone, en tu nombre, «Iniciar sesión con Apple», Miradas. El código te llegará a tu correo de siempre.</p>
<p>También puedes borrarla desde la app, sin código: «Mi perfil», «Borrar mi cuenta».</p>`,
    error,
  );

const confirmPage = (email: string, error?: string) =>
  page(
    'Escribe el código',
    `<p>Si hay una cuenta con el correo ${asText(email)}, le hemos enviado un código de 6 cifras. Sirve durante 10 minutos.</p>
<form method="post" action="${PATH}/confirmar">
<input type="hidden" name="email" value="${asText(email)}">
<label for="code">Código</label>
<input class="field" id="code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required>
<label class="sure"><input type="checkbox" name="sure" value="yes" required><span>Quiero borrar mi cuenta y todo lo que guarda. Sé que no se puede deshacer.</span></label>
<button>Borrar mi cuenta</button></form>
<p><a href="${PATH}">Pedir otro código</a></p>`,
    error,
  );

const donePage = page(
  'Tu cuenta está borrada',
  '<p>Se ha borrado todo salvo, durante 1 año, los bloqueos y las denuncias que hubiera. Las copias de seguridad que la tengan se borran en 30 días como máximo.</p>',
);

const WAIT = 'Has hecho demasiados intentos. Espera un poco y vuelve a probar.';

const asAddress = (text: string) =>
  text.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text) ? text.toLowerCase() : null;

/**
 * The web page the stores ask for, to delete an account without the app (story 6). Plain forms and no scripts; what is
 * typed travels in the body, never in the address (FR-012).
 */
@ApiExcludeController()
@Controller('borrar-cuenta')
export class DeletePage {
  private readonly log = new Logger('DeletePage');

  constructor(
    private readonly deleteAccount: DeleteAccount,
    @Inject(DATABASE) private readonly db: Database,
    @Inject(CONFIG) private readonly config: Config,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  @Get()
  async ask(@Res() reply: FastifyReply): Promise<void> {
    await send(reply, 200, askPage());
  }

  @Post('codigo')
  async sendCode(
    @Req() request: FastifyRequest,
    @Body() body: unknown,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    const typed = field(body, 'email');
    const email = asAddress(typed);
    if (!email) return send(reply, 400, askPage('Ese correo no parece completo. Revísalo.', typed));
    const key = this.config.IDENTITY_HASH_KEY;
    if (
      (await this.tooMany(request)) ||
      (await takeMailSend(this.db, key, email, this.clock)) > 0
    ) {
      return send(reply, 429, askPage(WAIT, email));
    }
    // Not waited for: how long it takes would tell whether the address has an account.
    this.deleteAccount
      .sendCode(email)
      .catch(() => this.log.error('A code to delete an account could not be sent'));
    return send(reply, 200, confirmPage(email));
  }

  @Post('confirmar')
  async confirm(
    @Req() request: FastifyRequest,
    @Body() body: unknown,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    const email = asAddress(field(body, 'email'));
    if (!email) return send(reply, 400, askPage('Escribe tu correo para empezar.'));
    if (await this.tooMany(request)) return send(reply, 429, confirmPage(email, WAIT));
    if (field(body, 'sure') !== 'yes') {
      return send(
        reply,
        400,
        confirmPage(email, 'Marca la casilla para confirmar que quieres borrarla.'),
      );
    }
    if (!(await this.deleteAccount.withCode(email, field(body, 'code')))) {
      return send(
        reply,
        400,
        confirmPage(email, 'Ese código no vale o ha caducado. Revísalo o pide otro.'),
      );
    }
    return send(reply, 200, donePage);
  }

  private async tooMany(request: FastifyRequest): Promise<boolean> {
    const key = this.config.IDENTITY_HASH_KEY;
    return (await take(this.db, key, `connection:${request.ip}`, BY_CONNECTION, this.clock)) > 0;
  }
}
