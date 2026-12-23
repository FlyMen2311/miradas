import sharp from 'sharp';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { aesSeal } from '../src/modules/moderation/adapters/aes-seal';
import { NoticeTimer } from '../src/modules/moderation/adapters/notice-timer';
import { CheckPhotos } from '../src/modules/moderation/application/check-photos';
import { CleanUp } from '../src/modules/moderation/application/clean-up';
import { PHOTO_CHECKER, type PhotoChecker } from '../src/modules/moderation/application/ports';
import { PHOTO_STORE, type PhotoStore } from '../src/modules/profile/application/photo-ports';
import { type Account, startMeetingApp } from './meeting-app';
import { startModerator } from './moderator';

const GOOD = { face: 0.9, nudity: 0, violence: 0 };
const DOUBT = { ...GOOD, nudity: 0.5 };
const NUDE = { ...GOOD, nudity: 0.95 };

describe('checking a photo before anyone else sees it (spec 007, story 3)', () => {
  let api: Awaited<ReturnType<typeof startMeetingApp>>;
  let mod: Awaited<ReturnType<typeof startModerator>>;
  let checker: PhotoChecker;
  let scores = GOOD;
  const stored = new Map<string, Buffer>();
  beforeAll(async () => {
    api = await startMeetingApp();
    mod = await startModerator(api, 'mod@x.test');
    const store = api.app.get<PhotoStore>(PHOTO_STORE, { strict: false });
    store.put = async (key, file) => void stored.set(key, file);
    store.get = async (key) => stored.get(key) ?? null;
    store.delete = async (key) => void stored.delete(key);
    checker = api.app.get<PhotoChecker>(PHOTO_CHECKER, { strict: false });
  });
  beforeEach(() => {
    // Not by itself, but when each test says.
    checker.check = async () => {
      throw new Error('Not now');
    };
  });
  afterAll(() => api?.stop());

  const check = async (seen = GOOD) => {
    scores = seen;
    checker.check = async () => scores;
    const failures = await api.app.get(CheckPhotos, { strict: false }).execute();
    checker.check = async () => {
      throw new Error('Not now');
    };
    return failures;
  };
  let shade = 0;
  /** Each with its own image. */
  async function upload(who: Account) {
    shade += 1;
    const image = await sharp({
      create: {
        width: 40,
        height: 30,
        channels: 3,
        background: { r: (shade * 40) % 256, g: shade * 5, b: 90 },
      },
    })
      .jpeg()
      .toBuffer();
    const head =
      '--b\r\nContent-Disposition: form-data; name="photo"; filename="f.jpg"\r\nContent-Type: image/jpeg\r\n\r\n';
    const answer = await api.app.inject({
      method: 'PUT',
      url: '/v1/me/photo',
      headers: { cookie: who.cookie, 'content-type': 'multipart/form-data; boundary=b' },
      payload: Buffer.concat([Buffer.from(head), image, Buffer.from('\r\n--b--\r\n')]),
    });
    expect(answer.statusCode).toBe(200);
    return answer.json();
  }
  const me = async (who: Account) => (await api.send(who, 'GET', '/me')).json();
  const row = async (who: Account) =>
    (
      await api.db.query('select id, object_key from photo_candidate where person = $1', [
        who.userId,
      ])
    ).rows[0];
  const published = async (who: Account) =>
    (await api.db.query('select object_key from photo where user_id = $1', [who.userId])).rows[0]
      ?.object_key;
  let turn = 0;
  const person = (name = 'Eva') => api.person(`f${++turn}@x.test`, name);
  /** Someone who has never had one. */
  async function without() {
    const eva = await person();
    await api.db.query('delete from photo where user_id = $1', [eva.userId]);
    return eva;
  }
  const visible = async (who: Account) =>
    (await api.send(who, 'POST', '/visibility', { minutes: 30 })).statusCode;
  const waits = async (who: Account) => {
    await upload(who);
    await check(DOUBT);
    return (await row(who)).id as string;
  };

  it('only its owner sees it until it is published, by itself if it is clearly right', async () => {
    const eva = await without();
    const sent = await upload(eva);
    expect(sent).toMatchObject({ complete: true, hasPhoto: true, newPhoto: { state: 'checking' } });
    expect((await api.send(eva, 'GET', '/me/photo')).statusCode).toBe(200);
    expect(await visible(eva)).toBeGreaterThanOrEqual(400);
    const { object_key: key } = await row(eva);

    await check();
    expect(await published(eva)).toBe(key);
    expect(stored.has(key)).toBe(true);
    const { rowCount } = await api.db.query(
      'select 1 from pending_object_deletion where object_key = $1',
      [key],
    );
    expect(rowCount).toBe(0);
    expect((await me(eva)).newPhoto).toBeUndefined();
    expect(await visible(eva)).toBeLessThan(300);
  });

  it('leaves the previous one in sight until the new one takes its place', async () => {
    const eva = await without();
    await upload(eva);
    await check();
    const first = await published(eva);
    await upload(eva);
    expect(await published(eva)).toBe(first);
    await check(NUDE);
    expect(await published(eva)).toBe(first);
    expect(await me(eva)).toMatchObject({
      complete: true,
      hasPhoto: true,
      newPhoto: { state: 'rejected', reason: 'nudity' },
    });
    await upload(eva);
    await check();
    expect(await published(eva)).not.toBe(first);
    expect(stored.has(first)).toBe(false);
  });

  it('asks for another to whoever has none that is right', async () => {
    const eva = await without();
    await upload(eva);
    await check({ ...GOOD, face: 0 });
    expect(await me(eva)).toMatchObject({
      complete: false,
      hasPhoto: false,
      newPhoto: { state: 'rejected', reason: 'no_face' },
    });
  });

  it('waits if the check fails, and does not hold up the others', async () => {
    const [eva, noa] = [await without(), await without()];
    await upload(eva);
    await upload(noa);
    const broken = stored.get((await row(eva)).object_key);
    checker.check = async (jpeg) => {
      if (broken?.equals(jpeg)) throw new Error('It failed');
      return GOOD;
    };
    expect(await api.app.get(CheckPhotos, { strict: false }).execute()).toBe(1);
    expect((await me(eva)).newPhoto).toEqual({ state: 'checking' });
    expect(await published(noa)).toBeDefined();
    expect(await check()).toBe(0);
    expect(await published(eva)).toBeDefined();
  });

  it('does not put on a new photo what was seen in the one before', async () => {
    const eva = await without();
    await upload(eva);
    checker.check = async () => {
      await upload(eva);
      return GOOD;
    };
    await api.app.get(CheckPhotos, { strict: false }).execute();
    expect(await published(eva)).toBeUndefined();
    expect((await me(eva)).newPhoto).toEqual({ state: 'checking' });
    await check();
  });

  it('is looked at by a person if it is doubtful', async () => {
    const eva = await without();
    const id = await waits(eva);
    expect((await me(eva)).newPhoto).toEqual({ state: 'review', reason: 'nudity' });
    expect((await mod.get()).body).toContain(`/fotos/${id}`);
    const page = (await mod.get(`/fotos/${id}`)).body;
    for (const secret of [eva.userId, 'Eva', '@x.test']) expect(page).not.toContain(secret);
    expect((await mod.get(`/fotos/${id}/imagen`)).headers['content-type']).toBe('image/jpeg');
    expect((await mod.post(`/fotos/${id}`, { verdict: 'constructor' })).statusCode).toBe(400);
    const both = await Promise.all([
      mod.post(`/fotos/${id}`, { verdict: 'publish' }),
      mod.post(`/fotos/${id}`, { verdict: 'nudity' }),
    ]);
    expect(both.map(({ statusCode }) => statusCode).sort()).toEqual([200, 409]);
    expect((await mod.get(`/fotos/${id}/imagen`)).statusCode).toBe(404);
  });

  it('is looked at once more by a person if its owner asks', async () => {
    const eva = await without();
    const ask = async () => {
      const { statusCode, body } = await api.send(eva, 'POST', '/me/photo/review', {});
      return body ? JSON.parse(body).code : statusCode;
    };
    expect(await ask()).toBe('NOT_REJECTED');
    await upload(eva);
    expect(await ask()).toBe('NOT_REJECTED');
    await check(NUDE);
    expect(await ask()).toBe(204);
    const { id } = await row(eva);
    expect((await mod.post(`/fotos/${id}`, { verdict: 'nudity' })).statusCode).toBe(200);
    expect((await me(eva)).newPhoto).toEqual({ state: 'rejected', reason: 'nudity' });
    expect(await ask()).toBe('ALREADY_REVIEWED');
    // Another photo is another matter.
    await upload(eva);
    await check(NUDE);
    expect(await ask()).toBe(204);
  });

  it('is not decided by its owner, nor by whoever reported them', async () => {
    const own = await waits(mod.account);
    const eva = await person();
    await api.meet(mod.account, eva);
    const [card] = await api.cards(mod.account);
    const report = { ticket: card?.ticket, reason: 'other' };
    await api.send(mod.account, 'POST', '/reports', report);
    const reported = await waits(eva);
    const list = (await mod.get()).body;
    for (const id of [own, reported]) {
      expect(list).not.toContain(id);
      expect((await mod.get(`/fotos/${id}/imagen`)).statusCode).toBe(404);
      expect((await mod.post(`/fotos/${id}`, { verdict: 'publish' })).statusCode).toBe(409);
      expect((await mod.post(`/fotos/${id}/conservar`, { sure: 'yes' })).statusCode).toBe(409);
    }
  });

  it('is kept for the authorities, and its owner cannot come back', async () => {
    const eva = await person();
    const email = `f${turn}@x.test`;
    const id = await waits(eva);
    const image = stored.get((await row(eva)).object_key);
    expect((await mod.post(`/fotos/${id}/conservar`, {})).statusCode).toBe(400);
    expect((await mod.post(`/fotos/${id}/conservar`, { sure: 'yes' })).statusCode).toBe(200);
    const standing = (await api.send(eva, 'GET', '/me/standing')).json();
    expect(standing.state).toBe('suspended');
    expect(JSON.stringify(standing)).not.toMatch(/menor|autoridad|underage/);
    expect([await published(eva), await row(eva)]).toEqual([undefined, undefined]);
    const { rows } = await api.db.query('select content from kept_evidence');
    const told = JSON.parse(
      aesSeal(api.config.IDENTITY_HASH_KEY, 'evidence').open(rows[0].content),
    );
    expect(told.person.email).toBe(email);
    expect(Buffer.from(told.photo, 'base64').equals(image ?? Buffer.alloc(0))).toBe(true);
    await api.db.query('delete from "user" where id = $1', [eva.userId]);
    await expect(api.signIn(email)).rejects.toThrow();
  });

  it('is told by mail to whoever moderates, and late too', async () => {
    const timer = api.app.get(NoticeTimer, { strict: false });
    await timer.run();
    const mails = async () =>
      (await api.mails()).filter(
        ({ to, subject }) => to === 'mod@x.test' && /^Miradas:/.test(subject),
      ).length;
    const before = await mails();
    const id = await waits(await without());
    await timer.run();
    expect(await mails()).toBe(before + 1);
    await api.db.query(
      `update photo_candidate set review_at = now() - interval '73 hours' where id = $1`,
      [id],
    );
    await timer.run();
    await timer.run();
    expect(await mails()).toBe(before + 2);
  });

  it('goes after a month if it was rejected, and with the account', async () => {
    const [eva, noa] = [await without(), await without()];
    await upload(eva);
    await upload(noa);
    await check(NUDE);
    const keys = [(await row(eva)).object_key, (await row(noa)).object_key];
    await api.db.query(
      `update photo_candidate set created_at = now() - interval '31 days' where person = $1`,
      [eva.userId],
    );
    await api.app.get(CleanUp, { strict: false }).execute();
    await api.db.query('delete from "user" where id = $1', [noa.userId]);
    const { rowCount } = await api.db.query(
      'select 1 from pending_object_deletion where object_key = any($1)',
      [keys],
    );
    expect(rowCount).toBe(2);
    expect(await row(eva)).toBeUndefined();
  });
});
