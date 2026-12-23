import { createHash } from 'node:crypto';
import { Body, Controller, Get, Inject, Logger, Post, Req, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { CLOCK, type Clock } from '../../../clock';
import { CONFIG, type Config } from '../../../config/env';
import type { Database } from '../../../db/database';
import { DATABASE } from '../../../db/database.module';
import { take, takeMailSend } from '../../identity/mail-limit';
import { DeleteAccount } from '../application/delete-account';

const PATH = '/borrar-cuenta';
/** Twenty requests a minute from one connection, as for signing in (FR-013). */
const BY_CONNECTION = [{ name: 'delete-page', milliseconds: 60_000, sends: 20 }];

const STYLE = `:root{color-scheme:light dark;--ink:#0b2420;--paper:#eef6f3;--action:#0b5c4c;--on:#fff;--bad:#a3182b}
@media(prefers-color-scheme:dark){:root{--ink:#e8f5f1;--paper:#0b1b18;--action:#8ff0d2;--on:#06231d;--bad:#ffb3bd}}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:1.0625rem/1.6 system-ui,sans-serif}
main{max-width:34rem;margin:0 auto;padding:2.5rem 1.25rem}h1{font-size:1.9rem;line-height:1.2}
label{display:block;font-weight:600;margin-top:1.25rem}.sure{display:flex;gap:.75rem;align-items:flex-start;font-weight:400}
.sure input{width:1.5rem;height:1.5rem;flex:none}
.field{width:100%;min-height:3rem;margin-top:.35rem;padding:.6rem .9rem;font:inherit;color:inherit;background:transparent;border:2px solid currentColor;border-radius:.75rem}
button{min-height:3rem;width:100%;margin-top:1.5rem;border:0;border-radius:1.5rem;background:var(--action);color:var(--on);font:inherit;font-weight:700;cursor:pointer}
:focus-visible{outline:3px solid var(--action);outline-offset:3px}.error{color:var(--bad);font-weight:600}a{color:inherit}`;

const POLICY = [
  "default-src 'none'",
  `style-src 'sha256-${createHash('sha256').update(STYLE).digest('base64')}'`,
  "form-action 'self'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
].join('; ');

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};
const asText = (text: string) => text.replace(/[&<>"']/g, (char) => ESCAPES[char] ?? '');

function page(title: string, content: string, error?: string): string {
  const alert = error ? `<p class="error" role="alert">${error}</p>` : '';
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · Miradas</title><style>${STYLE}</style></head><body><main><h1>${title}</h1>${alert}${content}</main></body></html>`;
}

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

/** The one field asked for, if it is text. */
const field = (body: unknown, name: string): string => {
  const value = (body as Record<string, unknown> | undefined)?.[name];
  return typeof value === 'string' ? value.trim() : '';
};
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

async function send(reply: FastifyReply, status: number, html: string): Promise<void> {
  await reply
    .status(status)
    .header('content-type', 'text/html; charset=utf-8')
    .header('cache-control', 'no-store')
    .header('referrer-policy', 'no-referrer')
    .header('x-content-type-options', 'nosniff')
    .header('content-security-policy', POLICY)
    .send(html);
}
