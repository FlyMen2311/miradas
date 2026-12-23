import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { migrateDatabase } from '../src/db/database';
import { testConfig } from './config';
import { fitsSchema } from './contract';
import { startMailbox, startPostgres } from './services';
import { signInByMail } from './sign-in';

const yearsAgo = (years: number) => {
  const date = new Date();
  date.setUTCFullYear(date.getUTCFullYear() - years);
  return date.toISOString().slice(0, 10);
};

describe('the age at sign-up', () => {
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

  const putBirthDate = (cookie: string, birthDate: unknown) =>
    app.inject({
      method: 'PUT',
      url: '/v1/me/birth-date',
      headers: { cookie },
      payload: { birthDate },
    });
  const getMe = (cookie: string) =>
    app.inject({ method: 'GET', url: '/v1/me', headers: { cookie } });
  const accounts = async (email: string) =>
    (await db.query('select count(*)::int as n from "user" where email = $1', [email])).rows[0].n;

  it('keeps an adult’s date, which cannot be changed afterwards', async () => {
    const { cookie } = await signInByMail(app, mailbox, 'gema@example.com');
    const saved = await putBirthDate(cookie, yearsAgo(30));
    expect(saved.statusCode).toBe(200);
    expect(saved.json()).toEqual({
      complete: false,
      birthDate: yearsAgo(30),
      secondChance: false,
      hasPhoto: false,
    });
    expect(fitsSchema('Me', saved.json())).toEqual({ ok: true, errors: 'No errors' });

    for (const other of [yearsAgo(31), yearsAgo(10)]) {
      const again = await putBirthDate(cookie, other);
      expect(again.statusCode).toBe(409);
      expect(again.json()).toEqual({ code: 'BIRTH_DATE_ALREADY_SET' });
    }
    expect((await getMe(cookie)).json().birthDate).toBe(yearsAgo(30));
    expect(await accounts('gema@example.com')).toBe(1);
  });

  it('asks again for what is not a date, without removing anything', async () => {
    const { cookie } = await signInByMail(app, mailbox, 'hugo@example.com');
    for (const value of ['mañana', '2001-02-29', 7, undefined]) {
      const response = await putBirthDate(cookie, value);
      expect(response.statusCode, String(value)).toBe(400);
      expect(response.json()).toEqual({ code: 'INVALID_BIRTH_DATE' });
    }
    expect(await accounts('hugo@example.com')).toBe(1);
  });

  it('removes the account of someone under 18 and refuses that address for a year', async () => {
    const { cookie } = await signInByMail(app, mailbox, 'ines@example.com');
    const refused = await putBirthDate(cookie, yearsAgo(17));
    expect(refused.statusCode).toBe(403);
    expect(refused.json()).toEqual({ code: 'UNDERAGE' });
    expect(await accounts('ines@example.com')).toBe(0);
    expect((await getMe(cookie)).statusCode).toBe(401);
    // Only the adult of the first test has a profile.
    expect(
      (await db.query('select count(*)::int as n from profile where birth_date is not null'))
        .rows[0].n,
    ).toBe(1);

    // What is kept: a fingerprint, that it was for the age and when it stops counting. Nothing that says who.
    const { rows } = await db.query(
      'select *, round(extract(epoch from expires_at - now()) / 86400)::int as days from blocked_identity',
    );
    expect(rows).toHaveLength(1);
    expect(Object.keys(rows[0]).sort()).toEqual(['days', 'expires_at', 'hash', 'why']);
    expect(rows[0].hash).toMatch(/^[0-9a-f]{64}$/);
    expect(rows[0].days).toBeGreaterThanOrEqual(365);
    expect(rows[0].days).toBeLessThanOrEqual(366);

    await db.query('delete from rate_limit');
    await expect(signInByMail(app, mailbox, 'Ines@Example.com')).rejects.toThrow(
      'UNDERAGE_BLOCKED',
    );
    expect(await accounts('ines@example.com')).toBe(0);

    // A year later.
    await db.query("update blocked_identity set expires_at = now() - interval '1 second'");
    await db.query('delete from rate_limit');
    await signInByMail(app, mailbox, 'ines@example.com');
    expect(await accounts('ines@example.com')).toBe(1);
  });

  it('asks for a session', async () => {
    const response = await getMe('');
    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual({ code: 'NO_SESSION' });
    expect((await putBirthDate('', yearsAgo(30))).statusCode).toBe(401);
  });
});
