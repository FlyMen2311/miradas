import { createTransport } from 'nodemailer';
import type { Config } from '../../config/env';

/** Sends the server's mails. Their texts are for people, so they are in Spanish. */
export function createMailer(config: Config) {
  const transport = createTransport(config.SMTP_URL);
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
  };
}

export type Mailer = ReturnType<typeof createMailer>;
