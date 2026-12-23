import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fitsSchema } from './contract';
import { startTellingApp } from './telling-app';

describe('the phones that are told (spec 008, story 3)', () => {
  let api: Awaited<ReturnType<typeof startTellingApp>>;
  beforeAll(async () => {
    api = await startTellingApp();
  });
  afterAll(() => api?.stop());

  const phones = async () =>
    (await api.db.query('select token, platform from phone order by token')).rows;

  it('is one for each session, and each phone tells a single account', async () => {
    const ana = await api.person('a@x.test');
    const bea = await api.person('b@x.test');
    expect((await api.register(ana, 'one')).statusCode).toBe(204);
    expect((await api.register(ana, 'two', 'ios')).statusCode).toBe(204);
    expect(await phones()).toEqual([{ token: 'two', platform: 'ios' }]);
    const other = await api.signIn('a@x.test');
    await api.register(other, 'one');
    expect(await phones()).toHaveLength(2);
    // Someone else signs in on the first one.
    await api.register(bea, 'one');
    const { rows } = await api.db.query(
      'select user_id from phone join session on session.id = session_id where phone.token = $1',
      ['one'],
    );
    expect(rows).toEqual([{ user_id: bea.userId }]);
    expect((await api.send(ana, 'DELETE', '/me/phone')).statusCode).toBe(204);
    expect((await api.send(ana, 'DELETE', '/me/phone')).statusCode).toBe(204);
    expect(await phones()).toEqual([{ token: 'one', platform: 'android' }]);
  });

  it('is forgotten when the session ends, by any path (FR-012, SC-005)', async () => {
    await api.db.query('delete from phone');
    const ana = await api.person('out@x.test');
    await api.register(ana, 'out');
    await api.app.inject({
      method: 'POST',
      url: '/v1/auth/sign-out',
      headers: { cookie: ana.cookie, origin: 'http://127.0.0.1:3100' },
      payload: {},
    });
    expect(await phones()).toEqual([]);

    const bea = await api.person('gone@x.test');
    await api.register(bea, 'gone');
    await api.db.query('delete from "user" where id = $1', [bea.userId]);
    expect(await phones()).toEqual([]);

    // One that has expired and is still there tells nothing.
    const eva = await api.person('old@x.test');
    const joe = await api.person('joe@x.test');
    await api.register(eva, 'old');
    await api.join(eva, joe);
    await api.db.query(
      `update session set expires_at = now() - interval '1 second' where user_id = $1`,
      [eva.userId],
    );
    expect(await api.told('old')).toEqual([]);
  });

  it('refuses what is not a phone, and whoever has no session', async () => {
    const ana = await api.person('bad@x.test');
    const bad = await api.send(ana, 'PUT', '/me/phone', { platform: 'web', token: 'x' });
    expect([bad.statusCode, bad.json().code]).toEqual([400, 'INVALID']);
    expect((await api.send({ cookie: '' }, 'PUT', '/me/phone', {})).statusCode).toBe(401);
  });

  it('keeps what each one wants to be told, everything at first (FR-011)', async () => {
    const ana = await api.person('settings@x.test');
    const read = async () => (await api.send(ana, 'GET', '/me/notices')).json();
    expect(await read()).toEqual({ looks: true, messages: true, coincidences: true });
    const settings = { looks: true, messages: false, coincidences: true };
    expect((await api.send(ana, 'PUT', '/me/notices', settings)).statusCode).toBe(204);
    expect(await read()).toEqual(settings);
    expect(fitsSchema('NoticeSettings', await read()).errors).toBe('No errors');
    expect((await api.send(ana, 'PUT', '/me/notices', { looks: false })).statusCode).toBe(400);
  });

  it('works the same while suspended: what concerns the account is told', async () => {
    const ana = await api.person('susp@x.test');
    await api.db.query(
      `insert into restriction (person, kind, why) values ($1, 'suspended', 'other')`,
      [ana.userId],
    );
    expect((await api.register(ana, 'susp')).statusCode).toBe(204);
    expect((await api.send(ana, 'GET', '/me/notices')).statusCode).toBe(200);
  });
});
