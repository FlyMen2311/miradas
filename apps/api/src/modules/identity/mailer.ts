import { createTransport } from 'nodemailer';
import type { Config } from '../../config/env';

export const MAILER = Symbol('Mailer');

const day = new Intl.DateTimeFormat('es-ES', { dateStyle: 'long', timeZone: 'Europe/Madrid' });

/** Sends the server's mails. Their texts are for people, so they are in Spanish. */
export function createMailer(config: Config) {
  // The library waits two minutes by itself; the app gives up much sooner.
  const transport = createTransport({
    url: config.SMTP_URL,
    connectionTimeout: 5_000,
    greetingTimeout: 5_000,
    socketTimeout: 8_000,
  });
  return {
    async sendCode(to: string, code: string): Promise<void> {
      await transport.sendMail({
        from: config.MAIL_FROM,
        to,
        subject: 'Tu código para entrar en Miradas',
        text: [
          `Tu código es ${code}`,
          '',
          'Sirve durante 10 minutos y una sola vez.',
          'Si no lo has pedido tú, puedes ignorar este mensaje: nadie entra sin él.',
        ].join('\n'),
      });
    },
    async sendDeletionCode(to: string, code: string): Promise<void> {
      await transport.sendMail({
        from: config.MAIL_FROM,
        to,
        subject: 'Tu código para borrar tu cuenta de Miradas',
        text: [
          `Tu código para borrar la cuenta es ${code}`,
          '',
          'Sirve durante 10 minutos y una sola vez. Al usarlo, tu cuenta se borra y no se puede recuperar.',
          'Si no lo has pedido tú, no se lo des a nadie y puedes ignorar este mensaje.',
        ].join('\n'),
      });
    },
    /** To whoever moderates. Nothing about what it is, nor about anyone (spec 007, FR-021). */
    async sendToReview(to: string, late: boolean): Promise<void> {
      await transport.sendMail({
        from: config.MAIL_FROM,
        to,
        subject: late ? 'Miradas: se ha pasado un plazo' : 'Miradas: hay algo por revisar',
        text: [
          late ? 'Hay algo que ya debería estar revisado.' : 'Hay algo nuevo por revisar.',
          '',
          `Pide un código en tu perfil y entra en ${config.AUTH_URL}/entrar`,
        ].join('\n'),
      });
    },
    async sendInactivityWarning(to: string, removal: Date): Promise<void> {
      await transport.sendMail({
        from: config.MAIL_FROM,
        to,
        subject: 'Tu cuenta de Miradas se borrará pronto',
        text: [
          'Hace casi dos años que no entras en Miradas.',
          '',
          `Si no entras antes del ${day.format(removal)}, borraremos tu cuenta con todo lo que guarda.`,
          'Para conservarla, basta con que abras la app y entres. Si ya no la quieres, no tienes que hacer nada.',
        ].join('\n'),
      });
    },
  };
}

export type Mailer = ReturnType<typeof createMailer>;
