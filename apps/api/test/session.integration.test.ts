import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { migrateDatabase } from '../src/db/database';
import { testConfig } from './config';
import { startMailbox, startPostgres } from './services';
import { signInByMail } from './sign-in';

describe('the session (FR-008)', () => {
  let postgres: Awaited<ReturnType<typeof startPostgres>>;
  let mailbox: Awaited<ReturnType<typeof startMailbox>>;
  let app: NestFastifyApplication;
  let db: Pool;

  beforeAll(async () => {
    [postgres, mailbox] = await Promise.all([startPostgres(), startMailbox()]);
    await migrateDatabase(postgres.url);
    app = await createApp(testConfig({ DATABASE_URL: postgres.url, SMTP_URL: mailbox.smtpUrl }));
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    db = new Pool({ connectionString: postgres.url });
  });

  afterAll(async () => {
    await db?.end();
    await app?.close();
    await mailbox?.stop();
    await postgres?.stop();
  });

  beforeEach(async () => {
    await db.query('delete from rate_limit');
  });

  const me = async (cookie: string) =>
    (await app.inject({ method: 'GET', url: '/v1/me', headers: { cookie } })).statusCode;
  /** As if that many days had gone by since the session was last used. */
  const letPass = (userId: string, days: number) =>
    db.query(
      `update session set expires_at = expires_at - make_interval(days => $2),
         updated_at = updated_at - make_interval(days => $2) where user_id = $1`,
      [userId, days],
    );
  const daysLeft = async (userId: string) =>
    (
      await db.query(
        `select round(extract(epoch from expires_at - now()) / 86400)::int as days
         from session where user_id = $1`,
        [userId],
      )
    ).rows[0]?.days;

  it('closed on one phone is worth nothing on the server, and leaves the others open', async () => {
    const one = await signInByMail(app, mailbox, 'ada@example.com');
    await db.query('delete from rate_limit');
    const other = await signInByMail(app, mailbox, 'ada@example.com');
    const closed = await app.inject({
      method: 'POST',
      url: '/v1/auth/sign-out',
      headers: { cookie: one.cookie, 'expo-origin': 'miradas://' },
      payload: {},
    });
    expect(closed.statusCode).toBe(200);
    expect(await me(one.cookie)).toBe(401);
    expect(await me(other.cookie)).toBe(200);
  });

  it('ends after 90 days without use', async () => {
    const { cookie, userId } = await signInByMail(app, mailbox, 'bea@example.com');
    await letPass(userId, 91);
    expect(await me(cookie)).toBe(401);
  });

  it('starts its 90 days again each time it is used, and notes that they came in', async () => {
    const { cookie, userId } = await signInByMail(app, mailbox, 'ciro@example.com');
    await letPass(userId, 89);
    await db.query(`update "user" set last_seen_at = now() - interval '89 days' where id = $1`, [
      userId,
    ]);
    expect(await daysLeft(userId)).toBe(1);
    // Only the route that hands the phone its renewed cookie renews the session: otherwise the phone's would end first.
    expect(await me(cookie)).toBe(200);
    expect(await daysLeft(userId)).toBe(1);
    const opened = await app.inject({
      method: 'GET',
      url: '/v1/auth/get-session',
      headers: { cookie },
    });
    expect(String(opened.headers['set-cookie'])).toMatch(/session_token=.*Max-Age=7776000/);
    expect(await daysLeft(userId)).toBe(90);
    const { rows } = await db.query(
      `select last_seen_at > now() - interval '1 minute' as now from "user" where id = $1`,
      [userId],
    );
    expect(rows[0].now).toBe(true);
  });
});
