import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type Valkey from 'iovalkey';
import { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { migrateDatabase } from '../src/db/database';
import {
  VISIBILITY_STORE,
  type VisibilityStore,
} from '../src/modules/encounters/application/ports';
import { openValkey } from '../src/valkey/valkey.module';
import { completeAccount } from './complete-account';
import { testConfig } from './config';
import { fitsSchema } from './contract';
import { startMailbox, startPostgres, startValkey } from './services';
import { signInByMail } from './sign-in';

const LATITUDE = 40.41689;
const LONGITUDE = -3.70346;

describe('being visible', () => {
  let postgres: Awaited<ReturnType<typeof startPostgres>>;
  let mailbox: Awaited<ReturnType<typeof startMailbox>>;
  let server: Awaited<ReturnType<typeof startValkey>>;
  let app: NestFastifyApplication;
  /** The same API when the position store does not answer. */
  let cutOff: NestFastifyApplication;
  let db: Pool;
  let valkey: Valkey;
  const written: string[] = [];

  beforeAll(async () => {
    for (const stream of [process.stdout, process.stderr]) {
      const write = stream.write.bind(stream);
      vi.spyOn(stream, 'write').mockImplementation((chunk, ...rest) => {
        written.push(String(chunk));
        return (write as (...args: unknown[]) => boolean)(chunk, ...rest);
      });
    }
    [postgres, mailbox, server] = await Promise.all([
      startPostgres(),
      startMailbox(),
      startValkey(),
    ]);
    await migrateDatabase(postgres.url);
    const start = async (overrides: object) => {
      const started = await createApp(
        testConfig({ DATABASE_URL: postgres.url, SMTP_URL: mailbox.smtpUrl, ...overrides }),
      );
      await started.init();
      await started.getHttpAdapter().getInstance().ready();
      return started;
    };
    app = await start({ VALKEY_URL: server.url });
    cutOff = await start({});
    db = new Pool({ connectionString: postgres.url });
    valkey = openValkey(server.url);
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    valkey?.disconnect();
    await db?.end();
    await app?.close();
    await cutOff?.close();
    await server?.stop();
    await mailbox?.stop();
    await postgres?.stop();
  });

  beforeEach(async () => {
    await db.query('delete from rate_limit');
    await valkey.flushall();
  });

  type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';
  const send = (cookie: string, method: Method, path: string, body?: object, to = app) =>
    to.inject({
      method,
      url: `/v1${path}`,
      headers: { cookie },
      ...(body ? { payload: body } : {}),
    });

  async function person(email: string) {
    const account = await signInByMail(app, mailbox, email);
    await completeAccount(db, account.userId);
    return account;
  }

  const start = async (cookie: string, minutes = 30) =>
    (await send(cookie, 'POST', '/visibility', { minutes })).json() as {
      id: string;
      until: string;
    };

  const place = (cookie: string, visibilityId: string, to = app) =>
    send(
      cookie,
      'PUT',
      '/visibility/position',
      { visibilityId, latitude: LATITUDE, longitude: LONGITUDE, accuracy: 10, simulated: false },
      to,
    );

  it('needs a session and a complete sign-up', async () => {
    expect((await send('', 'GET', '/visibility')).statusCode).toBe(401);
    const { cookie } = await signInByMail(app, mailbox, 'half@example.com');
    const refused = await send(cookie, 'POST', '/visibility', { minutes: 30 });
    expect([refused.statusCode, refused.json()]).toEqual([409, { code: 'INCOMPLETE' }]);
    expect(await valkey.keys('*')).toEqual([]);
  });

  it('lasts what was chosen, and the server ends it by itself', async () => {
    const { cookie, userId } = await person('lasts@example.com');
    expect((await send(cookie, 'POST', '/visibility', { minutes: 45 })).statusCode).toBe(400);

    const started = await send(cookie, 'POST', '/visibility', { minutes: 60 });
    expect(started.statusCode).toBe(201);
    expect(fitsSchema('Visibility', started.json()).errors).toBe('No errors');
    const left = await valkey.pttl(`visible:${userId}`);
    expect(left).toBeGreaterThan(59 * 60_000);
    expect(left).toBeLessThanOrEqual(60 * 60_000);
    expect((await send(cookie, 'GET', '/visibility')).json()).toEqual(started.json());

    await valkey.pexpire(`visible:${userId}`, 1);
    await vi.waitFor(async () =>
      expect((await send(cookie, 'GET', '/visibility')).json()).toEqual({ visible: false }),
    );
    const late = await place(cookie, started.json().id);
    expect([late.statusCode, late.json()]).toEqual([409, { code: 'NOT_VISIBLE' }]);
  });

  it('is of one phone at a time: the second one replaces the first', async () => {
    const { cookie } = await person('two-phones@example.com');
    const first = await start(cookie);
    const second = await start(cookie);
    expect((await place(cookie, first.id)).statusCode).toBe(409);
    expect((await place(cookie, second.id)).statusCode).toBe(204);
  });

  it('takes a position every 10 seconds at most, and only a possible one', async () => {
    const { cookie } = await person('often@example.com');
    const { id } = await start(cookie);
    expect((await place(cookie, id)).statusCode).toBe(204);
    const soon = await place(cookie, id);
    expect([soon.statusCode, soon.json()]).toEqual([429, { code: 'TOO_SOON' }]);
    const wrong = await send(cookie, 'PUT', '/visibility/position', {
      visibilityId: id,
      latitude: 91,
      longitude: 0,
      accuracy: 1,
      simulated: false,
    });
    expect([wrong.statusCode, wrong.json()]).toEqual([400, { code: 'INVALID_POSITION' }]);
  });

  it('leaves nothing behind when hiding, and a late position does not bring it back', async () => {
    const { cookie, userId } = await person('hides@example.com');
    const { id } = await start(cookie);
    await place(cookie, id);
    await valkey.sadd(`pairs:${userId}`, 'other');
    await valkey.sadd('pairs:other', userId);
    await valkey.set(`together:${[userId, 'other'].sort().join(':')}`, '1');

    expect((await send(cookie, 'DELETE', '/visibility')).statusCode).toBe(204);
    expect(await valkey.keys('*')).toEqual([]);
    expect((await place(cookie, id)).statusCode).toBe(409);
    expect(await valkey.keys('*')).toEqual([]);
    expect((await send(cookie, 'DELETE', '/visibility')).statusCode).toBe(204);
  });

  it('forgets where someone was when the phone stops sending', async () => {
    const { cookie, userId } = await person('silent@example.com');
    const { id } = await start(cookie);
    await place(cookie, id);
    expect(await valkey.ttl('geo')).toBeLessThanOrEqual(15 * 60);
    const store = app.get<VisibilityStore>(VISIBILITY_STORE, { strict: false });
    await store.forgetSilent(new Date(Date.now() - 60_000));
    expect(await valkey.zcard('geo')).toBe(1);
    await store.forgetSilent(new Date(Date.now() + 1_000));
    expect((await valkey.keys('*')).sort()).toEqual([`sent:${userId}`, `visible:${userId}`]);
  });

  it('ends when the consent is withdrawn and when the account is deleted', async () => {
    const { cookie } = await person('leaves@example.com');
    await place(cookie, (await start(cookie)).id);
    expect((await send(cookie, 'DELETE', '/me/seeks')).statusCode).toBe(200);
    expect(await valkey.keys('*')).toEqual([]);

    const seeks = { seeks: ['man'], consentVersion: '2026-12-22' };
    expect((await send(cookie, 'PUT', '/me/seeks', seeks)).statusCode).toBe(200);
    await place(cookie, (await start(cookie)).id);
    expect((await send(cookie, 'DELETE', '/me')).statusCode).toBe(204);
    expect(await valkey.keys('*')).toEqual([]);
  });

  it('says so when the position store is down, and the rest goes on', async () => {
    const { cookie } = await person('down@example.com');
    const answers = [
      await send(cookie, 'GET', '/visibility', undefined, cutOff),
      await send(cookie, 'POST', '/visibility', { minutes: 30 }, cutOff),
      await send(cookie, 'DELETE', '/visibility', undefined, cutOff),
      await place(cookie, '6f0c8c4e-6d0e-4b9e-9d0e-3f0d6b1f7a11', cutOff),
    ];
    for (const answer of answers) {
      expect([answer.statusCode, answer.json()]).toEqual([503, { code: 'UNAVAILABLE' }]);
    }
    expect((await send(cookie, 'GET', '/me', undefined, cutOff)).statusCode).toBe(200);
    expect((await send(cookie, 'DELETE', '/me', undefined, cutOff)).statusCode).toBe(204);
  });

  it('writes no coordinate in the logs', () => {
    const logs = written.join('');
    expect(logs).toContain('Not reachable');
    for (const value of ['40.41', '3.703']) expect(logs).not.toContain(value);
  });
});
