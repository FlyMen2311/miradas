import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Pool } from 'pg';
import sharp from 'sharp';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { migrateDatabase } from '../src/db/database';
import { Cleanup } from '../src/modules/account/application/cleanup';
import { testConfig } from './config';
import { startMailbox, startPhotoStore, startPostgres } from './services';
import { signInByMail } from './sign-in';

const DAY = 24 * 60 * 60 * 1000;
const inDays = (days: number) => new Date(Date.now() + days * DAY);

describe('deleting accounts', () => {
  let postgres: Awaited<ReturnType<typeof startPostgres>>;
  let mailbox: Awaited<ReturnType<typeof startMailbox>>;
  let store: Awaited<ReturnType<typeof startPhotoStore>>;
  let app: NestFastifyApplication;
  /** The same API when neither the photo store nor the mail server answers. */
  let cutOff: NestFastifyApplication;
  let db: Pool;

  beforeAll(async () => {
    [postgres, mailbox, store] = await Promise.all([
      startPostgres(),
      startMailbox(),
      startPhotoStore(),
    ]);
    await migrateDatabase(postgres.url);
    const start = async (overrides: object) => {
      const started = await createApp(testConfig({ DATABASE_URL: postgres.url, ...overrides }));
      await started.init();
      await started.getHttpAdapter().getInstance().ready();
      return started;
    };
    app = await start({ SMTP_URL: mailbox.smtpUrl, S3_ENDPOINT: store.endpoint });
    cutOff = await start({});
    db = new Pool({ connectionString: postgres.url });
  });

  afterAll(async () => {
    await db?.end();
    await app?.close();
    await cutOff?.close();
    await store?.stop();
    await mailbox?.stop();
    await postgres?.stop();
  });

  beforeEach(async () => {
    await db.query('truncate "user", rate_limit, verification, pending_object_deletion cascade');
    // The trigger of the photos queued theirs.
    await db.query('delete from pending_object_deletion');
  });

  const put = (cookie: string, path: string, payload: object) =>
    app.inject({ method: 'PUT', url: `/v1/me${path}`, headers: { cookie }, payload });

  /** An account with everything it can have, and the key of its photo. */
  async function complete(email: string) {
    const account = await signInByMail(app, mailbox, email);
    const { cookie, userId } = account;
    await put(cookie, '/birth-date', { birthDate: '1990-05-03' });
    await put(cookie, '/profile', { name: 'Ada', gender: 'woman' });
    await put(cookie, '/seeks', { seeks: ['man'], consentVersion: '2026-12-22' });
    await put(cookie, '/age-range', { min: 20, max: 30 });
    const jpeg = await sharp({ create: { width: 9, height: 9, channels: 3, background: '#8cc' } })
      .jpeg()
      .toBuffer();
    const saved = await app.inject({
      method: 'PUT',
      url: '/v1/me/photo',
      headers: { cookie, 'content-type': 'multipart/form-data; boundary=b' },
      payload: Buffer.concat([
        Buffer.from('--b\r\nContent-Disposition: form-data; name="photo"; filename="f"\r\n\r\n'),
        jpeg,
        Buffer.from('\r\n--b--\r\n'),
      ]),
    });
    expect(saved.json().complete).toBe(true);
    const { rows } = await db.query('select object_key from photo_candidate where person = $1', [
      userId,
    ]);
    return { ...account, key: rows[0].object_key as string };
  }

  const remove = (from: NestFastifyApplication, cookie: string) =>
    from.inject({ method: 'DELETE', url: '/v1/me', headers: { cookie } });

  /** Every row of every table, as text: what is left of someone would show here. */
  async function everything(): Promise<string> {
    const { rows: tables } = await db.query(
      `select table_name from information_schema.tables where table_schema = 'public'`,
    );
    const all = await Promise.all(
      tables.map(({ table_name }) => db.query(`select t::text as row from "${table_name}" t`)),
    );
    return all.flatMap(({ rows }) => rows.map(({ row }) => row)).join('\n');
  }
  const exists = async (userId: string) =>
    (await db.query('select 1 from "user" where id = $1', [userId])).rowCount === 1;
  const queued = async () =>
    (await db.query('select object_key from pending_object_deletion')).rows.map(
      (row) => row.object_key,
    );

  describe('from the app', () => {
    it('leaves no row, no photo and no session (SC-005)', async () => {
      const { cookie, userId, key } = await complete('ada@example.com');
      const other = await complete('bruno@example.com');
      expect(await store.has(key)).toBe(true);

      const response = await remove(app, cookie);
      expect(response.statusCode).toBe(204);
      expect(response.body).toBe('');

      const left = await everything();
      for (const trace of [userId, 'ada@example.com', key]) expect(left).not.toContain(trace);
      expect(await store.has(key)).toBe(false);
      const me = await app.inject({ method: 'GET', url: '/v1/me', headers: { cookie } });
      expect(me.statusCode).toBe(401);
      // Nobody else's is touched.
      expect(await exists(other.userId)).toBe(true);
      expect(await store.has(other.key)).toBe(true);
    });

    it('asks for a session', async () => {
      expect((await remove(app, '')).statusCode).toBe(401);
    });

    it('lets the same address start from nothing', async () => {
      const before = await complete('ciro@example.com');
      await remove(app, before.cookie);
      await db.query('delete from rate_limit');
      const after = await signInByMail(app, mailbox, 'ciro@example.com');
      expect(after.userId).not.toBe(before.userId);
      const me = await app.inject({
        method: 'GET',
        url: '/v1/me',
        headers: { cookie: after.cookie },
      });
      expect(me.json()).toEqual({ complete: false, secondChance: false, hasPhoto: false });
    });

    it('works without the photo store, whose photo is removed later', async () => {
      const { cookie, userId, key } = await complete('dora@example.com');
      expect((await remove(cutOff, cookie)).statusCode).toBe(204);
      expect(await exists(userId)).toBe(false);
      expect(await queued()).toEqual([key]);

      // Not yet: something noted a moment ago may be an upload under way.
      await app.get(Cleanup).run(new Date());
      expect(await store.has(key)).toBe(true);
      // The store still does not answer: it stays noted.
      expect(await cutOff.get(Cleanup).run(inDays(1))).toEqual(['objects']);
      expect(await queued()).toEqual([key]);

      expect(await app.get(Cleanup).run(inDays(1))).toEqual([]);
      expect(await store.has(key)).toBe(false);
      expect(await queued()).toEqual([]);
    });
  });

  describe('from the web page', () => {
    const post = (path: string, fields: Record<string, string>) =>
      app.inject({
        method: 'POST',
        url: `/borrar-cuenta${path}`,
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        payload: new URLSearchParams(fields).toString(),
      });
    async function codeFor(email: string, previous?: string): Promise<string> {
      let code: string | undefined;
      // It is sent after answering.
      await expect
        .poll(async () => {
          code = (await mailbox.messages())
            .filter(({ to, subject }) => to === email && subject.includes('borrar'))
            .map(({ text }) => text.match(/\b\d{6}\b/)?.[0])
            .find((found) => found !== previous);
          return code;
        })
        .toBeDefined();
      return code as string;
    }

    it('explains itself in Spanish, without scripts and without being kept or framed', async () => {
      const page = await app.inject({ method: 'GET', url: '/borrar-cuenta' });
      expect(page.statusCode).toBe(200);
      expect(page.headers['content-type']).toBe('text/html; charset=utf-8');
      expect(page.headers['cache-control']).toBe('no-store');
      expect(page.headers['referrer-policy']).toBe('no-referrer');
      expect(page.headers['content-security-policy']).toContain("default-src 'none'");
      expect(page.headers['content-security-policy']).toContain("frame-ancestors 'none'");
      expect(page.body).toContain('<html lang="es">');
      expect(page.body).toContain('privaterelay.appleid.com');
      expect(page.body).toContain('desde la app');
      expect(page.body).not.toContain('<script');
      // Forms are posted: nothing typed ends up in an address (FR-012).
      expect(page.body).not.toMatch(/<form(?![^>]*method="post")/);
    });

    it('deletes the account with the code sent to its address', async () => {
      const { userId, key } = await complete('elsa@example.com');
      await db.query('delete from rate_limit');
      const asked = await post('/codigo', { email: ' Elsa@Example.com ' });
      expect(asked.statusCode).toBe(200);
      const code = await codeFor('elsa@example.com');

      const unsure = await post('/confirmar', { email: 'elsa@example.com', code });
      expect(unsure.statusCode).toBe(400);
      expect(await exists(userId)).toBe(true);

      const done = await post('/confirmar', { email: 'elsa@example.com', code, sure: 'yes' });
      expect(done.statusCode).toBe(200);
      expect(done.body).toContain('Tu cuenta está borrada');
      const left = await everything();
      for (const trace of [userId, 'elsa@example.com', key]) expect(left).not.toContain(trace);
      expect(await store.has(key)).toBe(false);
    });

    it('answers the same whether or not the address has an account', async () => {
      await signInByMail(app, mailbox, 'fran@example.com');
      await db.query('delete from rate_limit');
      const same = async (path: string, fields: Record<string, string>) => {
        const [known, unknown] = await Promise.all(
          ['fran@example.com', 'gala@example.com'].map((email) => post(path, { email, ...fields })),
        );
        expect(known?.statusCode).toBe(unknown?.statusCode);
        expect(known?.body.replaceAll('fran@', 'gala@')).toBe(unknown?.body);
      };
      await same('/codigo', {});
      await codeFor('fran@example.com');
      await same('/confirmar', { code: 'abcdef', sure: 'yes' });
      // Asked again at once: both wait.
      await same('/codigo', {});
      expect((await mailbox.messages()).some(({ to }) => to === 'gala@example.com')).toBe(false);
    });

    it('gives five attempts and ten minutes to a code', async () => {
      const { userId } = await signInByMail(app, mailbox, 'hugo@example.com');
      const email = 'hugo@example.com';
      const attempt = (code: string) => post('/confirmar', { email, code, sure: 'yes' });
      await db.query('delete from rate_limit');
      await post('/codigo', { email });
      const code = await codeFor(email);
      const wrong = code === '000000' ? '111111' : '000000';
      for (let i = 0; i < 5; i += 1) expect((await attempt(wrong)).statusCode).toBe(400);
      expect((await attempt(code)).statusCode).toBe(400);

      await db.query('delete from rate_limit');
      await post('/codigo', { email });
      const next = await codeFor(email, code);
      await db.query(`update verification set expires_at = now() - interval '1 second'`);
      expect((await attempt(next)).statusCode).toBe(400);
      expect(await exists(userId)).toBe(true);
    });

    it('does not take a code to sign in, nor give one', async () => {
      const email = 'iris@example.com';
      const { userId } = await signInByMail(app, mailbox, email);
      await db.query('delete from rate_limit');
      await post('/codigo', { email });
      const signIn = await app.inject({
        method: 'POST',
        url: '/v1/auth/sign-in/email-otp',
        headers: { origin: 'http://127.0.0.1:3100' },
        payload: { email, otp: await codeFor(email) },
      });
      expect(signIn.statusCode).toBeGreaterThanOrEqual(400);
      expect(await exists(userId)).toBe(true);
    });

    it('limits the requests from one connection', async () => {
      const statuses: number[] = [];
      for (let i = 0; i < 21; i += 1) {
        statuses.push((await post('/codigo', { email: `n${i}@example.com` })).statusCode);
      }
      expect(statuses.slice(0, 20).every((status) => status === 200)).toBe(true);
      expect(statuses[20]).toBe(429);
    });

    it('writes back what was typed as text, and refuses what is not an address', async () => {
      const page = await post('/codigo', { email: '"><b>@x' });
      expect(page.statusCode).toBe(400);
      expect(page.body).not.toContain('<b>');
      const tricky = await post('/codigo', { email: `a"onfocus="x'<i>@example.com` });
      expect(tricky.body).not.toContain('"onfocus="');
      expect(tricky.body).not.toContain('<i>');
    });
  });

  describe('by the daily cleanup', () => {
    const run = (days: number) => app.get(Cleanup).run(inDays(days));
    const warnings = async (email: string) =>
      (await mailbox.messages()).filter(
        ({ to, subject }) => to === email && subject.includes('se borrará'),
      );

    it('removes a sign-up left unfinished for 7 days, never one that was finished', async () => {
      const unfinished = await signInByMail(app, mailbox, 'juan@example.com');
      const withdrawn = await complete('kira@example.com');
      // Incomplete again, but it was finished once.
      await app.inject({
        method: 'DELETE',
        url: '/v1/me/seeks',
        headers: { cookie: withdrawn.cookie },
      });
      await run(6.9);
      expect(await exists(unfinished.userId)).toBe(true);
      expect(await run(7.1)).toEqual([]);
      expect(await exists(unfinished.userId)).toBe(false);
      expect(await exists(withdrawn.userId)).toBe(true);
    });

    it('forgets who was refused for their age after their year', async () => {
      await db.query(`insert into blocked_identity values ('h', now() + interval '365 days')`);
      await run(364);
      expect((await db.query('select 1 from blocked_identity')).rowCount).toBe(1);
      await run(366);
      expect((await db.query('select 1 from blocked_identity')).rowCount).toBe(0);
    });

    it('warns 30 days before two years without coming in, then deletes (SC-008)', async () => {
      const { userId, key } = await complete('lola@example.com');
      await run(699);
      expect(await warnings('lola@example.com')).toHaveLength(0);

      await run(701);
      await run(702);
      expect(await warnings('lola@example.com')).toHaveLength(1);
      await run(730.5);
      expect(await exists(userId)).toBe(true);

      await run(732);
      expect(await exists(userId)).toBe(false);
      expect(await store.has(key)).toBe(false);
    });

    it('gives the 30 days even when the warning went out late', async () => {
      const { userId } = await complete('mara@example.com');
      await run(1000);
      await run(1029);
      expect(await exists(userId)).toBe(true);
      await run(1031);
      expect(await exists(userId)).toBe(false);
    });

    it('keeps whoever comes back, and warns them anew two years later', async () => {
      const { userId } = await complete('nico@example.com');
      await run(701);
      await db.query('update "user" set last_seen_at = $1 where id = $2', [inDays(710), userId]);
      await run(740);
      expect(await exists(userId)).toBe(true);
      await run(710 + 701);
      expect(await warnings('nico@example.com')).toHaveLength(2);
      expect(await exists(userId)).toBe(true);
    });

    it('deletes nobody it could not warn', async () => {
      const { userId } = await complete('olga@example.com');
      expect(await cutOff.get(Cleanup).run(inDays(701))).toEqual(['warnings']);
      await cutOff.get(Cleanup).run(inDays(740));
      expect(await exists(userId)).toBe(true);
    });

    it('forgets old codes and counters, which hold addresses', async () => {
      await db.query(
        `insert into verification (id, identifier, value, expires_at)
         values ('v', 'sign-in-otp-pau@example.com', 'x', now() + interval '10 minutes')`,
      );
      await db.query(`insert into rate_limit values ('r', '10.0.0.1/x', 1, $1)`, [Date.now()]);
      await run(0);
      expect(await everything()).toContain('pau@example.com');
      expect(await everything()).toContain('10.0.0.1');
      await run(2);
      expect(await everything()).not.toContain('pau@example.com');
      expect(await everything()).not.toContain('10.0.0.1');
    });

    it('does nothing while another copy of the API is at it', async () => {
      const { userId } = await signInByMail(app, mailbox, 'quique@example.com');
      const holder = await db.connect();
      await holder.query('begin');
      await holder.query(`select pg_advisory_xact_lock(hashtext('account-cleanup'))`);
      expect(await run(8)).toEqual([]);
      expect(await exists(userId)).toBe(true);
      await holder.query('commit');
      holder.release();
      await run(8);
      expect(await exists(userId)).toBe(false);
    });
  });
});
