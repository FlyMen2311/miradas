import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { migrateDatabase } from '../src/db/database';
import { testConfig } from './config';
import { fitsSchema } from './contract';
import { startMailbox, startPostgres } from './services';
import { signInByMail } from './sign-in';

describe('the answers of sign-up', () => {
  let postgres: Awaited<ReturnType<typeof startPostgres>>;
  let mailbox: Awaited<ReturnType<typeof startMailbox>>;
  let app: NestFastifyApplication;
  let db: Pool;
  const written: string[] = [];

  beforeAll(async () => {
    for (const stream of [process.stdout, process.stderr]) {
      const write = stream.write.bind(stream);
      vi.spyOn(stream, 'write').mockImplementation((chunk, ...rest) => {
        written.push(String(chunk));
        return (write as (...args: unknown[]) => boolean)(chunk, ...rest);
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

  const send = (cookie: string, method: 'GET' | 'PUT' | 'DELETE', path: string, body?: object) =>
    app.inject({
      method,
      url: `/v1/me${path}`,
      headers: { cookie },
      ...(body ? { payload: body } : {}),
    });

  async function adult(email: string) {
    const account = await signInByMail(app, mailbox, email);
    await send(account.cookie, 'PUT', '/birth-date', { birthDate: '1990-05-03' });
    return account;
  }

  const consent = { consentVersion: '2026-12-22' };

  it('keeps every answer, which can be changed later', async () => {
    const { cookie, userId } = await adult('julia@example.com');
    await send(cookie, 'PUT', '/profile', { name: '  Julia ' });
    await send(cookie, 'PUT', '/profile', { gender: 'woman' });
    await send(cookie, 'PUT', '/seeks', { seeks: ['man', 'woman'], ...consent });
    await send(cookie, 'PUT', '/age-range', { min: 25, max: 40 });
    const last = await send(cookie, 'PUT', '/profile', { secondChance: true });
    expect(last.statusCode).toBe(200);
    expect(last.json()).toEqual({
      // No photo yet (story 4).
      complete: false,
      name: 'Julia',
      birthDate: '1990-05-03',
      gender: 'woman',
      seeks: ['man', 'woman'],
      ageMin: 25,
      ageMax: 40,
      secondChance: true,
      hasPhoto: false,
    });
    expect(fitsSchema('Me', last.json())).toEqual({ ok: true, errors: 'No errors' });
    expect((await send(cookie, 'GET', '')).json()).toEqual(last.json());

    const changed = await send(cookie, 'PUT', '/age-range', { min: 30, max: 30 });
    expect(changed.json()).toMatchObject({ ageMin: 30, ageMax: 30, name: 'Julia' });

    const { rows } = await db.query(
      'select consent_at is not null as given, consent_version from preference where user_id = $1',
      [userId],
    );
    expect(rows[0]).toEqual({ given: true, consent_version: '2026-12-22' });
  });

  it('erases who they want to meet when the consent is withdrawn', async () => {
    const { cookie, userId } = await adult('karim@example.com');
    await send(cookie, 'PUT', '/seeks', { seeks: ['woman'], ...consent });
    await send(cookie, 'PUT', '/age-range', { min: 20, max: 30 });
    const response = await send(cookie, 'DELETE', '/seeks');
    expect(response.statusCode).toBe(200);
    expect(response.json()).not.toHaveProperty('seeks');
    expect(response.json()).toMatchObject({ ageMin: 20, complete: false });
    const { rows } = await db.query(
      'select seeks, consent_at, consent_version from preference where user_id = $1',
      [userId],
    );
    expect(rows[0]).toEqual({ seeks: null, consent_at: null, consent_version: null });
  });

  it('refuses what breaks a rule, changing nothing', async () => {
    const { cookie } = await adult('lola@example.com');
    const before = (await send(cookie, 'GET', '')).json();
    const refused = [
      ['/profile', { name: 'a'.repeat(31) }, 'INVALID_PROFILE'],
      ['/profile', { name: 'Eva 612345678' }, 'NAME_NOT_ALLOWED'],
      ['/profile', { gender: 'other' }, 'INVALID_PROFILE'],
      ['/seeks', { seeks: [], ...consent }, 'INVALID_SEEKS'],
      ['/seeks', { seeks: ['man'] }, 'INVALID_SEEKS'],
      ['/age-range', { min: 17, max: 30 }, 'INVALID_AGE_RANGE'],
    ] as const;
    for (const [path, body, code] of refused) {
      const response = await send(cookie, 'PUT', path, body);
      expect(response.statusCode, `${path} ${JSON.stringify(body)}`).toBe(400);
      expect(response.json()).toEqual({ code });
    }
    expect((await send(cookie, 'GET', '')).json()).toEqual(before);
  });

  // Someone under 18 leaves before anything else about them is stored.
  it('stores nothing else before the birth date', async () => {
    const { cookie, userId } = await signInByMail(app, mailbox, 'mario@example.com');
    for (const [path, body] of [
      ['/profile', { name: 'Mario' }],
      ['/seeks', { seeks: ['man'], ...consent }],
      ['/age-range', { min: 20, max: 30 }],
    ] as const) {
      const response = await send(cookie, 'PUT', path, body);
      expect(response.statusCode, path).toBe(400);
      expect(response.json()).toEqual({ code: 'BIRTH_DATE_REQUIRED' });
    }
    const { rows } = await db.query(
      'select (select count(*) from profile where user_id = $1 and num_nonnulls(name, gender, birth_date) > 0)::int + (select count(*) from preference where user_id = $1)::int as n',
      [userId],
    );
    expect(rows[0].n).toBe(0);
  });

  it('lets nobody read or change what is another’s', async () => {
    const nora = await adult('nora@example.com');
    const omar = await adult('omar@example.com');
    await send(nora.cookie, 'PUT', '/profile', { name: 'Nora' });
    // There is no way to name another person: whatever is added to the request is refused or ignored.
    const attempt = await send(omar.cookie, 'PUT', `/profile?userId=${nora.userId}`, {
      name: 'Omar',
    });
    expect(attempt.json().name).toBe('Omar');
    expect(
      (await send(omar.cookie, 'PUT', '/profile', { name: 'X', userId: nora.userId })).statusCode,
    ).toBe(400);
    expect((await send(nora.cookie, 'GET', '')).json().name).toBe('Nora');
  });

  it('answers only with a session', async () => {
    for (const [method, path] of [
      ['PUT', '/profile'],
      ['PUT', '/seeks'],
      ['DELETE', '/seeks'],
      ['PUT', '/age-range'],
    ] as const) {
      const response = await send('', method, path, method === 'PUT' ? {} : undefined);
      expect(response.statusCode, `${method} ${path}`).toBe(401);
    }
  });

  it('writes no name, date or answer where the server logs', () => {
    const logs = written.join('\n');
    for (const value of ['Julia', 'Nora', '1990-05-03', 'non_binary', '@example.com']) {
      expect(logs).not.toContain(value);
    }
  });
});
