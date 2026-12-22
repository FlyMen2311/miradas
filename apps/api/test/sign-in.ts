import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { startMailbox } from './services';

/** Signs in as the app does, with the code that reaches the test mailbox. Throws with the server's error code. */
export async function signInByMail(
  app: NestFastifyApplication,
  mailbox: Awaited<ReturnType<typeof startMailbox>>,
  email: string,
): Promise<{ cookie: string; userId: string }> {
  const post = (path: string, payload: object) =>
    app.inject({
      method: 'POST',
      url: `/v1/auth${path}`,
      headers: { origin: 'http://127.0.0.1:3100' },
      payload,
    });
  await post('/email-otp/send-verification-otp', { email, type: 'sign-in' });
  const mail = (await mailbox.messages()).find((message) => message.to === email.toLowerCase());
  const otp = mail?.text.match(/\b\d{6}\b/)?.[0];
  if (!otp) throw new Error('No code received');
  const response = await post('/sign-in/email-otp', { email, otp });
  if (response.statusCode !== 200) throw new Error(response.json().code);
  return {
    cookie: String(response.headers['set-cookie']).split(';')[0] ?? '',
    userId: response.json().user.id,
  };
}
