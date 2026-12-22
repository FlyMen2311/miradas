import { generateKeyPairSync, type KeyObject, sign } from 'node:crypto';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { migrateDatabase } from '../src/db/database';
import { Cleanup } from '../src/modules/account/application/cleanup';
import { testConfig } from './config';
import { startMailbox, startPostgres } from './services';
import { signInByMail } from './sign-in';

const GOOGLE = 'web-client.apps.googleusercontent.com';
const BUNDLE = 'app.miradas';

const base64 = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
function jwt(key: KeyObject, claims: object) {
  const now = Math.floor(Date.now() / 1000);
  const text = `${base64({ alg: 'RS256', kid: 'k' })}.${base64({ iat: now, exp: now + 600, ...claims })}`;
  return `${text}.${sign('sha256', Buffer.from(text), key).toString('base64url')}`;
}

/** Google and Apple are played here, with keys of our own; the server checks their tokens as it checks the real ones. */
describe('signing in with Google and Apple', () => {
  const theirs = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const forger = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const ours = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const keys = {
    keys: [{ ...theirs.publicKey.export({ format: 'jwk' }), kid: 'k', alg: 'RS256' }],
  };
  /** What Apple's server was asked, and whether it answers. */
  let apple: { path: string; body: URLSearchParams }[] = [];
  let appleAnswers = true;

  let postgres: Awaited<ReturnType<typeof startPostgres>>;
  let mailbox: Awaited<ReturnType<typeof startMailbox>>;
  let app: NestFastifyApplication;
  let db: Pool;

  beforeAll(async () => {
    [postgres, mailbox] = await Promise.all([startPostgres(), startMailbox()]);
    await migrateDatabase(postgres.url);
    const real = globalThis.fetch;
    vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
      const url = new URL(input instanceof Request ? input.url : input);
      if (url.hostname === 'www.googleapis.com') return Response.json(keys);
      if (url.hostname !== 'appleid.apple.com') return real(input, init);
      if (url.pathname === '/auth/keys') return Response.json(keys);
      const body = new URLSearchParams(String(init?.body));
      apple.push({ path: url.pathname, body });
      if (!appleAnswers) return new Response('', { status: 503 });
      if (url.pathname === '/auth/revoke') return new Response('');
      return body.get('code') === 'good'
        ? Response.json({ refresh_token: 'apple-refresh-token' })
        : Response.json({ error: 'invalid_grant' }, { status: 400 });
    });
    app = await createApp(
      testConfig({
        DATABASE_URL: postgres.url,
        SMTP_URL: mailbox.smtpUrl,
        GOOGLE_CLIENT_IDS: [GOOGLE],
        APPLE_BUNDLE_ID: BUNDLE,
        APPLE_TEAM_ID: 'TEAM',
        APPLE_KEY_ID: 'KEY',
        APPLE_PRIVATE_KEY: ours.privateKey.export({ type: 'pkcs8', format: 'pem' }) as string,
      }),
    );
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    db = new Pool({ connectionString: postgres.url });
  });

  afterAll(async () => {
    vi.unstubAllGlobals();
    await db?.end();
    await app?.close();
    await mailbox?.stop();
    await postgres?.stop();
  });

  beforeEach(async () => {
    await db.query('truncate "user", rate_limit, blocked_identity cascade');
    await db.query('delete from pending_apple_revocation');
    apple = [];
    appleAnswers = true;
  });

  const google = (sub: string, email: string, claims = {}, key = theirs.privateKey) =>
    jwt(key, {
      iss: 'https://accounts.google.com',
      aud: GOOGLE,
      sub,
      email,
      email_verified: true,
      name: 'Pepa Pérez',
      picture: 'https://example.com/pepa.jpg',
      ...claims,
    });
  const fromApple = (sub: string, claims = {}) =>
    jwt(theirs.privateKey, { iss: 'https://appleid.apple.com', aud: BUNDLE, sub, ...claims });

  const post = (path: string, payload: object, cookie = '') =>
    app.inject({
      method: 'POST',
      url: `/v1/auth${path}`,
      headers: { 'expo-origin': 'miradas://', cookie },
      payload,
    });
  const enter = async (provider: string, token: string) => {
    await db.query('delete from rate_limit');
    const response = await post('/sign-in/social', { provider, idToken: { token } });
    return {
      status: response.statusCode,
      code: response.json()?.code as string | undefined,
      message: response.json()?.message as string | undefined,
      userId: response.json()?.user?.id as string,
      cookie: String(response.headers['set-cookie']).split(';')[0] ?? '',
    };
  };
  const users = async () => (await db.query('select count(*)::int as n from "user"')).rows[0].n;

  it('creates an account, and later signs into that same one', async () => {
    const first = await enter('google', google('g1', 'pepa@example.com'));
    expect(first.status).toBe(200);
    const me = await app.inject({
      method: 'GET',
      url: '/v1/me',
      headers: { cookie: first.cookie },
    });
    expect(me.json()).toEqual({ complete: false, secondChance: false, hasPhoto: false });
    expect((await enter('google', google('g1', 'pepa@example.com'))).userId).toBe(first.userId);
    expect(await users()).toBe(1);
  });

  it('keeps nothing else of what Google says: name, picture or tokens', async () => {
    await enter('google', google('g1', 'pepa@example.com'));
    await enter('google', google('g1', 'pepa@example.com'));
    const { rows } = await db.query(
      'select u.name, u.image, a.id_token, a.access_token, a.refresh_token, a.scope from "user" u join account a on a.user_id = u.id',
    );
    expect(rows).toEqual([
      {
        name: '',
        image: null,
        id_token: null,
        access_token: null,
        refresh_token: null,
        scope: null,
      },
    ]);
  });

  it('refuses a token that is not theirs, not for us, or old', async () => {
    const now = Math.floor(Date.now() / 1000);
    for (const token of [
      google('g1', 'pepa@example.com', {}, forger.privateKey),
      google('g1', 'pepa@example.com', { aud: 'another-app' }),
      google('g1', 'pepa@example.com', { iss: 'https://evil.example' }),
      google('g1', 'pepa@example.com', { iat: now - 7200, exp: now - 3600 }),
      'nonsense',
    ]) {
      expect((await enter('google', token)).status).toBeGreaterThanOrEqual(400);
    }
    expect(await users()).toBe(0);
  });

  it('refuses an address its owner has not proved', async () => {
    const claims = { email_verified: false };
    const response = await enter('google', google('g1', 'victim@example.com', claims));
    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(await users()).toBe(0);
  });

  it('serves only the native way in, not the one through a browser', async () => {
    expect((await post('/sign-in/social', { provider: 'google' })).statusCode).toBe(400);
    const { cookie } = await enter('google', google('g1', 'pepa@example.com'));
    expect((await post('/link-social', { provider: 'google' }, cookie)).statusCode).toBe(400);
  });

  it('does not join an account of the same address until its code proves it (research D3)', async () => {
    const mine = await signInByMail(app, mailbox, 'pepa@example.com');
    const refused = await enter('google', google('g1', 'pepa@example.com'));
    expect(refused.status).toBe(401);
    // What the app looks for, to offer the code by mail and then join them.
    expect([refused.code, refused.message]).toEqual(['OAUTH_LINK_ERROR', 'account not linked']);

    const token = { token: google('g1', 'pepa@example.com') };
    const linked = await post('/link-social', { provider: 'google', idToken: token }, mine.cookie);
    expect(linked.statusCode).toBe(200);
    expect((await enter('google', google('g1', 'pepa@example.com'))).userId).toBe(mine.userId);

    // Never an account of another address.
    const other = { token: google('g2', 'otra@example.com') };
    const wrong = await post('/link-social', { provider: 'google', idToken: other }, mine.cookie);
    expect(wrong.statusCode).toBeGreaterThanOrEqual(400);
  });

  it('lets a code into the account made with Google', async () => {
    const { userId } = await enter('google', google('g1', 'pepa@example.com'));
    expect((await signInByMail(app, mailbox, 'pepa@example.com')).userId).toBe(userId);
  });

  it('knows whoever comes from Apple without an address the second time', async () => {
    const claims = { email: 'x1@privaterelay.appleid.com', email_verified: 'true' };
    const first = await enter('apple', fromApple('a1', claims));
    expect(first.status).toBe(200);
    expect((await enter('apple', fromApple('a1'))).userId).toBe(first.userId);
    expect((await enter('apple', fromApple('a2'))).status).toBe(401);
    expect(await users()).toBe(1);
  });

  it('keeps out for a year whoever is under 18, also with another address', async () => {
    const { cookie } = await enter('google', google('g1', 'nino@example.com'));
    const refused = await app.inject({
      method: 'PUT',
      url: '/v1/me/birth-date',
      headers: { cookie },
      payload: { birthDate: `${new Date().getUTCFullYear() - 12}-01-01` },
    });
    expect(refused.statusCode).toBe(403);
    for (const email of ['nino@example.com', 'nuevo@example.com']) {
      const again = await enter('google', google('g1', email));
      expect([again.status, again.code]).toEqual([403, 'UNDERAGE_BLOCKED']);
    }
    expect(await users()).toBe(0);
  });

  describe("Apple's permission", () => {
    const authorize = (cookie: string, code: string) =>
      app.inject({
        method: 'PUT',
        url: '/v1/me/apple-authorization',
        headers: { cookie },
        payload: { code },
      });
    const queued = async () =>
      (await db.query('select 1 from pending_apple_revocation')).rowCount ?? 0;
    const signUp = () =>
      enter('apple', fromApple('a1', { email: 'a@example.com', email_verified: true }));
    const remove = (cookie: string) =>
      app.inject({ method: 'DELETE', url: '/v1/me', headers: { cookie } });

    it('is kept encrypted and given back when the account goes', async () => {
      const { cookie } = await signUp();
      expect((await authorize(cookie, 'good')).statusCode).toBe(204);
      expect(apple[0]?.body.get('client_id')).toBe(BUNDLE);
      const [header, claims, signature] = (apple[0]?.body.get('client_secret') ?? '').split('.');
      expect(signature).toHaveLength(86);
      expect(JSON.parse(Buffer.from(header ?? '', 'base64url').toString())).toEqual({
        alg: 'ES256',
        kid: 'KEY',
      });
      expect(JSON.parse(Buffer.from(claims ?? '', 'base64url').toString())).toMatchObject({
        iss: 'TEAM',
        sub: BUNDLE,
        aud: 'https://appleid.apple.com',
      });
      const { rows } = await db.query('select refresh_token from apple_token');
      expect(rows[0].refresh_token).not.toContain('apple-refresh-token');

      expect((await remove(cookie)).statusCode).toBe(204);
      expect(apple[1]?.path).toBe('/auth/revoke');
      expect(apple[1]?.body.get('token')).toBe('apple-refresh-token');
      expect(await queued()).toBe(0);
    });

    it('is given back later if Apple does not answer', async () => {
      const { cookie } = await signUp();
      await authorize(cookie, 'good');
      appleAnswers = false;
      expect((await remove(cookie)).statusCode).toBe(204);
      expect(await queued()).toBe(1);
      expect(await app.get(Cleanup).run(new Date())).toEqual(['revocations']);
      appleAnswers = true;
      expect(await app.get(Cleanup).run(new Date())).toEqual([]);
      expect(await queued()).toBe(0);
    });

    it('is also given back when it is the cleanup that removes the account', async () => {
      const { cookie } = await signUp();
      await authorize(cookie, 'good');
      await app.get(Cleanup).run(new Date(Date.now() + 8 * 24 * 60 * 60 * 1000));
      expect(await users()).toBe(0);
      expect(apple.at(-1)?.path).toBe('/auth/revoke');
      expect(await queued()).toBe(0);
    });

    it('is not given back while the account exists, though a second phone brings another', async () => {
      const { cookie } = await signUp();
      await authorize(cookie, 'good');
      await authorize(cookie, 'good');
      await app.get(Cleanup).run(new Date());
      expect(await queued()).toBe(0);
      expect(apple.map(({ path }) => path)).toEqual(['/auth/token', '/auth/token']);
    });

    it('is given back though another one cannot be read', async () => {
      await db.query("insert into pending_apple_revocation values ('damaged')");
      const { cookie } = await signUp();
      await authorize(cookie, 'good');
      appleAnswers = false;
      await remove(cookie);
      appleAnswers = true;
      expect(await app.get(Cleanup).run(new Date())).toEqual(['revocations']);
      expect(apple.at(-1)?.path).toBe('/auth/revoke');
      expect(await queued()).toBe(1);
    });

    it('does not make others wait: deleting an account only gives back its own', async () => {
      const first = await signUp();
      await authorize(first.cookie, 'good');
      appleAnswers = false;
      await remove(first.cookie);
      apple = [];
      const other = await enter('google', google('g1', 'otra@example.com'));
      expect((await remove(other.cookie)).statusCode).toBe(204);
      expect(apple).toEqual([]);
    });

    it('refuses a code that Apple refuses, and asks for a session', async () => {
      const { cookie } = await signUp();
      const wrong = await authorize(cookie, 'bad');
      expect([wrong.statusCode, wrong.json()]).toEqual([400, { code: 'INVALID_CODE' }]);
      expect((await authorize('', 'good')).statusCode).toBe(401);
    });
  });

  it('is not offered by a server without their keys', async () => {
    const bare = await createApp(testConfig({ DATABASE_URL: postgres.url }));
    await bare.init();
    await bare.getHttpAdapter().getInstance().ready();
    const response = await bare.inject({
      method: 'POST',
      url: '/v1/auth/sign-in/social',
      headers: { 'expo-origin': 'miradas://' },
      payload: { provider: 'google', idToken: { token: google('g1', 'pepa@example.com') } },
    });
    expect(response.statusCode).toBeGreaterThanOrEqual(400);
    await bare.close();
  });
});
