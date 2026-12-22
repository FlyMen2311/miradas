import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { migrateDatabase } from '../src/db/database';
import { testConfig } from './config';
import { startMailbox, startPostgres } from './services';

describe('signing in with a code sent by mail', () => {
  let postgres: Awaited<ReturnType<typeof startPostgres>>;
  let mailbox: Awaited<ReturnType<typeof startMailbox>>;
  let app: NestFastifyApplication;
  let db: Pool;
  const written: string[] = [];

  beforeAll(async () => {
    // Everything the server prints, to check that no address is ever in it (FR-012).
    for (const stream of [process.stdout, process.stderr]) {
      const write = stream.write.bind(stream);
      vi.spyOn(stream, 'write').mockImplementation((chunk, ...rest) => {
        written.push(String(chunk));
        return (write as (...args: unknown[]) => boolean)(chunk, ...rest);
      });
    }
    for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) {
      vi.spyOn(console, level).mockImplementation((...args) => {
        written.push(args.map((arg) => String(JSON.stringify(arg) ?? arg)).join(' '));
      });
    }
    [postgres, mailbox] = await Promise.all([startPostgres(), startMailbox()]);
    await migrateDatabase(postgres.url);
    app = await createApp(testConfig({ DATABASE_URL: postgres.url, SMTP_URL: mailbox.smtpUrl }));
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    db = new Pool({ connectionString: postgres.url });
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await db?.end();
    await app?.close();
    await mailbox?.stop();
    await postgres?.stop();
  });

  beforeEach(async () => {
    await db.query('delete from rate_limit');
  });

  const post = (path: string, body: object, ip = '10.0.0.1') =>
    app.inject({
      method: 'POST',
      url: `/v1/auth${path}`,
      headers: { origin: 'http://127.0.0.1:3100' },
      payload: body,
      remoteAddress: ip,
    });

  const askCode = (email: string, ip?: string) =>
    post('/email-otp/send-verification-otp', { email, type: 'sign-in' }, ip);

  async function codeFor(email: string): Promise<string> {
    const mail = (await mailbox.messages()).find((message) => message.to === email);
    const code = mail?.text.match(/\b\d{6}\b/)?.[0];
    if (!code) throw new Error('No code received');
    return code;
  }

  const signIn = (email: string, otp: string) => post('/sign-in/email-otp', { email, otp });

  const wrong = (code: string) => (code === '000000' ? '111111' : '000000');

  it('sends a code in Spanish and opens a session with it', async () => {
    expect((await askCode('ana@example.com')).statusCode).toBe(200);
    const [mail] = await mailbox.messages();
    expect(mail?.subject).toBe('Tu código para entrar en Miradas');

    const response = await signIn('ana@example.com', await codeFor('ana@example.com'));
    expect(response.statusCode).toBe(200);
    const cookie = String(response.headers['set-cookie']);
    expect(cookie).toContain('session_token=');

    const session = await app.inject({
      method: 'GET',
      url: '/v1/auth/get-session',
      headers: { cookie: cookie.split(';')[0] ?? '' },
    });
    expect(session.json().user.email).toBe('ana@example.com');
    const { rows } = await db.query(
      // Rounded: the two instants are taken a few milliseconds apart.
      'select ip_address, user_agent, round(extract(epoch from expires_at - created_at) / 86400)::int as days from session',
    );
    // Neither the address nor the browser is kept, and it lasts 90 days.
    expect(rows[0]?.ip_address ?? '').toBe('');
    expect(rows[0]?.user_agent ?? '').toBe('');
    expect(rows[0]?.days).toBe(90);
  });

  it('signs the same address into the same account', async () => {
    await askCode('bea@example.com');
    const first = await signIn('bea@example.com', await codeFor('bea@example.com'));
    await db.query('delete from rate_limit');
    await askCode('bea@example.com');
    const second = await signIn('bea@example.com', await codeFor('bea@example.com'));
    expect(second.json().user.id).toBe(first.json().user.id);
    const { rows } = await db.query('select count(*)::int as n from "user" where email = $1', [
      'bea@example.com',
    ]);
    expect(rows[0]?.n).toBe(1);
  });

  it('refuses a wrong code, and the right one too after five wrong ones', async () => {
    await askCode('carla@example.com');
    const code = await codeFor('carla@example.com');
    for (let attempt = 0; attempt < 5; attempt++) {
      const response = await signIn('carla@example.com', wrong(code));
      expect(response.statusCode).toBeGreaterThanOrEqual(400);
    }
    expect((await signIn('carla@example.com', code)).statusCode).toBeGreaterThanOrEqual(400);
  });

  it('refuses a code after ten minutes', async () => {
    await askCode('dani@example.com');
    const code = await codeFor('dani@example.com');
    const { rows } = await db.query(
      "select round(extract(epoch from expires_at - created_at) / 60)::int as minutes from verification where identifier like '%dani@example.com'",
    );
    expect(rows[0]?.minutes).toBe(10);
    await db.query("update verification set expires_at = now() - interval '1 second'");
    expect((await signIn('dani@example.com', code)).statusCode).toBeGreaterThanOrEqual(400);
  });

  it('sends one code a minute and five an hour to an address, from any connection', async () => {
    const received = async () =>
      (await mailbox.messages()).filter((mail) => mail.to === 'eva@example.com').length;
    expect((await askCode('eva@example.com', '10.0.0.2')).statusCode).toBe(200);
    const again = await askCode('Eva@Example.com', '10.0.0.3');
    expect(again.statusCode).toBe(429);
    expect(Number(again.headers['retry-after'])).toBeGreaterThan(0);
    expect(await received()).toBe(1);

    for (let send = 2; send <= 6; send++) {
      // A minute passes.
      await db.query(
        "update rate_limit set last_request = last_request - 61000 where key like 'mail-gap:%'",
      );
      const response = await askCode('eva@example.com', `10.0.1.${send}`);
      expect(response.statusCode).toBe(send <= 5 ? 200 : 429);
    }
    expect(await received()).toBe(5);
    const { rows } = await db.query('select key from rate_limit');
    expect(JSON.stringify(rows).toLowerCase()).not.toContain('eva@example.com');
  });

  // The library ships many more routes, some of which send mail without passing the limit by address.
  it('serves only the routes the app uses', async () => {
    const before = (await mailbox.messages()).length;
    for (const path of [
      '/email-otp/request-password-reset',
      '/forget-password/email-otp',
      '/email-otp/check-verification-otp',
      '/email-otp/send-verification-otp/',
      '/x/../forget-password/email-otp',
      '/sign-up/email',
      '/update-user',
    ]) {
      const response = await post(path, { email: 'ana@example.com', type: 'forget-password' });
      expect(response.statusCode, path).toBe(404);
    }
    expect((await mailbox.messages()).length).toBe(before);
  });

  it('keeps no name or picture sent along with the code', async () => {
    await askCode('fran@example.com');
    const response = await post('/sign-in/email-otp', {
      email: 'fran@example.com',
      otp: await codeFor('fran@example.com'),
      name: 'Fran',
      image: 'https://example.org/face.png',
    });
    expect(response.statusCode).toBe(200);
    const { rows } = await db.query('select name, image from "user" where email = $1', [
      'fran@example.com',
    ]);
    expect(rows[0]).toEqual({ name: '', image: null });
  });

  it('never writes an address where the server logs', () => {
    expect(written.join('\n').toLowerCase()).not.toContain('@example.com');
  });
});
