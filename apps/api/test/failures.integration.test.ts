import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { migrateDatabase } from '../src/db/database';
import { testConfig } from './config';
import { startMailbox, startPostgres } from './services';
import { signInByMail } from './sign-in';

const EMAIL = 'pepa@example.com';

describe('when something the API needs fails', () => {
  let postgres: Awaited<ReturnType<typeof startPostgres>>;
  let mailbox: Awaited<ReturnType<typeof startMailbox>>;
  let app: NestFastifyApplication;
  let db: Pool;

  const start = async (extra: Parameters<typeof testConfig>[0]) => {
    const started = await createApp(testConfig({ DATABASE_URL: postgres.url, ...extra }));
    await started.init();
    await started.getHttpAdapter().getInstance().ready();
    return started;
  };
  const askCode = (
    on: NestFastifyApplication,
    email: string,
    headers = {},
    remoteAddress?: string,
  ) =>
    on.inject({
      method: 'POST',
      url: '/v1/auth/email-otp/send-verification-otp',
      headers: { 'expo-origin': 'miradas://', ...headers },
      payload: { email, type: 'sign-in' },
      ...(remoteAddress ? { remoteAddress } : {}),
    });

  beforeAll(async () => {
    [postgres, mailbox] = await Promise.all([startPostgres(), startMailbox()]);
    await migrateDatabase(postgres.url);
    app = await start({ SMTP_URL: mailbox.smtpUrl });
    db = new Pool({ connectionString: postgres.url });
  });

  afterAll(async () => {
    await db?.end();
    await app?.close();
    await mailbox?.stop();
    await postgres?.stop();
  });

  beforeEach(() => db.query('truncate "user", rate_limit, verification cascade'));

  /** All that is printed while `run` runs with that table missing. */
  async function printedWithout(
    table: string,
    run: () => Promise<{ statusCode: number; body: string }>,
  ) {
    let printed = '';
    const keep = (...parts: unknown[]) => {
      printed += parts
        .map((part) =>
          part instanceof Error ? `${part.stack} ${String(part.cause)}` : String(part),
        )
        .join(' ');
      return true;
    };
    const spies = [
      vi.spyOn(process.stdout, 'write').mockImplementation(keep),
      vi.spyOn(process.stderr, 'write').mockImplementation(keep),
      vi.spyOn(console, 'error').mockImplementation(keep),
      vi.spyOn(console, 'warn').mockImplementation(keep),
      vi.spyOn(console, 'log').mockImplementation(keep),
    ];
    await db.query(`alter table ${table} rename to missing`);
    try {
      const response = await run();
      return { printed, status: response.statusCode, body: response.body };
    } finally {
      await db.query(`alter table missing rename to ${table}`);
      for (const spy of spies) spy.mockRestore();
    }
  }

  it('does not print the answers of a person (FR-012)', async () => {
    const { cookie, userId } = await signInByMail(app, mailbox, EMAIL);
    const { printed, status, body } = await printedWithout('profile', () =>
      app.inject({
        method: 'PUT',
        url: '/v1/me/profile',
        headers: { cookie },
        payload: { name: 'Pepa', gender: 'non_binary' },
      }),
    );
    expect(status).toBe(500);
    // Enough to find the cause: PostgreSQL's code for a table that is not there.
    expect(printed).toContain('42P01');
    for (const value of ['Pepa', 'non_binary', userId, EMAIL]) {
      expect(printed).not.toContain(value);
      expect(body).not.toContain(value);
    }
  });

  it('does not print an address, neither signing in nor on the page to delete the account', async () => {
    for (const run of [
      () =>
        app.inject({
          method: 'POST',
          url: '/v1/auth/sign-in/email-otp',
          headers: { 'expo-origin': 'miradas://' },
          payload: { email: EMAIL, otp: '123456' },
        }),
      () =>
        app.inject({
          method: 'POST',
          url: '/borrar-cuenta/confirmar',
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
          payload: new URLSearchParams({ email: EMAIL, code: '123456', sure: 'yes' }).toString(),
        }),
    ]) {
      const { printed, status, body } = await printedWithout('verification', run);
      expect(status).toBe(500);
      expect(printed).toContain('42P01');
      expect(printed).not.toContain(EMAIL);
      expect(body).not.toContain(EMAIL);
    }
  });

  it('says that the code could not be sent, and lets ask for it again', async () => {
    const noMail = await start({ SMTP_URL: 'smtp://127.0.0.1:1' });
    const failed = await askCode(noMail, 'Pepa@example.com');
    expect([failed.statusCode, failed.json().code]).toEqual([503, 'MAIL_NOT_SENT']);
    expect((await askCode(noMail, EMAIL)).statusCode).toBe(503);
    await noMail.close();
    // The failed ones do not count for the limit by address.
    expect((await askCode(app, EMAIL)).statusCode).toBe(200);
    expect((await askCode(app, EMAIL)).statusCode).toBe(429);
  });

  it('counts each person behind a trusted proxy apart, and believes nobody else', async () => {
    const proxied = await start({ SMTP_URL: mailbox.smtpUrl, TRUSTED_PROXIES: ['10.0.0.1'] });
    const page = (forwarded: string, remoteAddress: string) =>
      proxied.inject({
        method: 'POST',
        url: '/borrar-cuenta/confirmar',
        headers: {
          'content-type': 'application/x-www-form-urlencoded',
          'x-forwarded-for': forwarded,
        },
        payload: 'email=a%40example.com&code=1',
        remoteAddress,
      });
    for (let i = 0; i < 20; i++) await page('1.1.1.1', '10.0.0.1');
    expect((await page('1.1.1.1', '10.0.0.1')).statusCode).toBe(429);
    expect((await page('2.2.2.2', '10.0.0.1')).statusCode).not.toBe(429);
    for (let i = 0; i < 20; i++) await page(`3.3.3.${i}`, '9.9.9.9');
    expect((await page('3.3.3.99', '9.9.9.9')).statusCode).toBe(429);
    await proxied.close();
  });

  it('migrates once when several copies start together', async () => {
    await db.query('create database fresh');
    const url = new URL(postgres.url);
    url.pathname = '/fresh';
    await expect(
      Promise.all([1, 2, 3].map(() => migrateDatabase(url.toString()))),
    ).resolves.toBeDefined();
  });
});
