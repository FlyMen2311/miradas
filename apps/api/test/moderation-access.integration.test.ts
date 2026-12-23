import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DrizzleModerators } from '../src/modules/moderation/adapters/drizzle-moderators';
import { codeAt } from '../src/modules/moderation/adapters/totp';
import { MODERATORS } from '../src/modules/moderation/application/ports';
import { type Account, startMeetingApp } from './meeting-app';

const WRONG = 'No se ha podido entrar';

describe('the way in to the reports (spec 007, FR-001, research D3)', () => {
  let api: Awaited<ReturnType<typeof startMeetingApp>>;
  let mod: Account;
  let secret: string;
  const moderators = () => api.app.get<DrizzleModerators>(MODERATORS, { strict: false });

  beforeAll(async () => {
    api = await startMeetingApp();
    mod = await api.person('mod@x.test', 'Mod');
  });
  afterAll(() => api?.stop());
  beforeEach(async () => {
    await api.db.query('delete from rate_limit');
    secret =
      new URL((await moderators().authorize('Mod@x.test')) ?? '').searchParams.get('secret') ?? '';
  });

  const get = (url: string, cookie = '') => api.app.inject({ url, headers: { cookie } });
  const post = (url: string, fields: Record<string, string>, cookie = '') =>
    api.app.inject({
      method: 'POST',
      url,
      headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
      payload: new URLSearchParams(fields).toString(),
    });
  const code = async () =>
    (await api.send(mod, 'POST', '/me/moderation-code')).json().code as string;
  const enter = async (first: string, second = codeAt(secret, new Date())) =>
    post('/entrar', { code: first, second });
  const session = async () => {
    const { statusCode, headers } = await enter(await code());
    expect(statusCode).toBe(303);
    return String(headers['set-cookie']);
  };

  it('opens with the two codes, for eight hours and only for these pages', async () => {
    const cookie = await session();
    expect(cookie).toMatch(
      /^moderation=[\w-]{43}; Path=\/moderacion; Max-Age=28800; HttpOnly; SameSite=Strict$/,
    );
    const mine = cookie.split(';')[0] ?? '';
    expect((await get('/moderacion', mine)).statusCode).toBe(200);
    // It is not a session of the app, and that of the app does not open this.
    expect((await get('/v1/me', mine)).statusCode).toBe(401);
    expect((await get('/moderacion', mod.cookie)).statusCode).toBe(404);

    await api.db.query(`update moderation_session set expires_at = now()`);
    expect((await get('/moderacion', mine)).statusCode).toBe(404);
  });

  it('answers to the rest what an address that does not exist answers', async () => {
    for (const path of ['/moderacion', '/moderacion/salir', '/moderacion/nada']) {
      const [real, invented] = [await get(path, mod.cookie), await get('/invented', mod.cookie)];
      expect(real.statusCode).toBe(404);
      expect(real.body.replace(path, '/invented')).toBe(invented.body);
    }
    const eva = await api.person('eva@x.test');
    const refused = await api.send(eva, 'POST', '/me/moderation-code');
    expect(refused.statusCode).toBe(404);
  });

  it('does not take a code twice, neither of the two', async () => {
    const [first, other] = [await code(), await code()];
    const second = codeAt(secret, new Date());
    expect((await enter(first, second)).statusCode).toBe(303);
    expect((await enter(first, codeAt(secret, new Date(Date.now() + 30_000)))).body).toContain(
      WRONG,
    );
    expect((await enter(other, second)).body).toContain(WRONG);
  });

  it('says the same whichever is wrong, and spends the first', async () => {
    const good = await code();
    const wrong = await enter(good, '000000');
    const invented = await enter('00000000');
    expect([wrong.statusCode, wrong.body]).toEqual([400, invented.body]);
    expect((await enter(good)).statusCode).toBe(400);
  });

  it('gives a code of two minutes', async () => {
    const { expiresAt } = (await api.send(mod, 'POST', '/me/moderation-code')).json();
    const left = new Date(expiresAt).getTime() - Date.now();
    expect(left).toBeGreaterThan(110_000);
    expect(left).toBeLessThanOrEqual(120_000);
  });

  it('limits the tries', async () => {
    for (let turn = 0; turn < 10; turn++) await enter('00000000');
    expect((await enter(await code())).statusCode).toBe(429);
  });

  it('closes when leaving, and at once for whoever no longer moderates', async () => {
    const left = (await session()).split(';')[0] ?? '';
    expect((await post('/moderacion/salir', {}, left)).statusCode).toBe(303);
    expect((await get('/moderacion', left)).statusCode).toBe(404);

    secret =
      new URL((await moderators().authorize('mod@x.test')) ?? '').searchParams.get('secret') ?? '';
    const mine = (await session()).split(';')[0] ?? '';
    expect((await get('/moderacion', mine)).statusCode).toBe(200);
    expect(await moderators().withdraw('mod@x.test')).toBe(true);
    expect((await get('/moderacion', mine)).statusCode).toBe(404);
    expect((await api.send(mod, 'POST', '/me/moderation-code')).statusCode).toBe(404);
  });

  it('keeps nothing in the database that opens it', async () => {
    const token = (await session()).match(/moderation=([\w-]+)/)?.[1] ?? '';
    const { rows } = await api.db.query('select * from moderator, moderation_session');
    expect(rows).toHaveLength(1);
    expect(JSON.stringify(rows)).not.toContain(token);
    expect(JSON.stringify(rows)).not.toContain(secret);
    expect(await moderators().authorize('nobody@x.test')).toBeNull();
  });

  it('is given and taken away by a command on the server, which shows the secret once', async () => {
    const run = (...words: string[]) =>
      promisify(execFile)(
        process.execPath,
        ['-r', '@swc-node/register', 'src/modules/moderation/moderator.ts', ...words],
        { env: { ...process.env, ...asEnvironment(api.config) } },
      ).then(
        ({ stdout }) => stdout,
        (error) => `failed: ${error.stdout}`,
      );
    const added = await run('add', 'mod@x.test');
    secret = new URL(added.match(/otpauth:\S+/)?.[0] ?? '').searchParams.get('secret') ?? '';
    expect((await enter(await code())).statusCode).toBe(303);
    expect(await run('remove', 'mod@x.test')).toBe('Done.\n');
    expect((await api.send(mod, 'POST', '/me/moderation-code')).statusCode).toBe(404);
    expect(await run('add', 'nobody@x.test')).toContain('failed: There is no account');
    expect(await run()).toContain('failed: node dist');
  }, 30_000);
});

const asEnvironment = (config: object) =>
  Object.fromEntries(
    Object.entries(config).flatMap(([name, value]) =>
      typeof value === 'string' || typeof value === 'number' ? [[name, String(value)]] : [],
    ),
  );
