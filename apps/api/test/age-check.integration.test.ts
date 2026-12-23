import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CleanUp } from '../src/modules/moderation/application/clean-up';
import { PHOTO_STORE, type PhotoStore } from '../src/modules/profile/application/photo-ports';
import { type Account, startMeetingApp } from './meeting-app';
import { startModerator } from './moderator';

describe('proving to be of age (spec 007, story 5)', () => {
  let api: Awaited<ReturnType<typeof startMeetingApp>>;
  let mod: Awaited<ReturnType<typeof startModerator>>;
  let second: typeof mod;
  let image: Buffer;
  const stored = new Map<string, Buffer>();
  beforeAll(async () => {
    api = await startMeetingApp();
    mod = await startModerator(api, 'mod@x.test');
    second = await startModerator(api, 'second@x.test');
    image = await sharp({ create: { width: 40, height: 30, channels: 3, background: '#c87' } })
      .jpeg()
      .toBuffer();
    const store = api.app.get<PhotoStore>(PHOTO_STORE, { strict: false });
    store.put = async (key, file) => void stored.set(key, file);
    store.get = async (key) => stored.get(key) ?? null;
    store.delete = async (key) => void stored.delete(key);
  });
  afterAll(() => api?.stop());

  let turn = 0;
  /** Eva, hidden by a report of age and asked to prove it from the page. */
  async function asked(reporter?: Account) {
    const name = `a${++turn}`;
    const eva = await api.person(`${name}-e@x.test`, 'Eva');
    const ana = reporter ?? (await api.person(`${name}-a@x.test`, 'Ana'));
    await reportAge(ana, eva);
    const { rows } = await api.db.query(`select id from report where reported = $1`, [eva.userId]);
    const decided = await (reporter ? second : mod).post(`/denuncias/${rows[0].id}`, {
      reports: rows[0].id,
      kind: 'age_check',
      rule: 'underage',
      note: 'Demuestra tu edad',
    });
    expect(decided.statusCode).toBe(200);
    const id = (await state(eva)).measures[0].id as string;
    return { eva, ana, id, email: `${name}-e@x.test` };
  }
  async function reportAge(from: Account, about: Account) {
    await api.meet(from, about);
    const [card] = await api.cards(from);
    await api.send(from, 'POST', '/reports', { ticket: card?.ticket, reason: 'underage' });
  }
  const state = async (who: Account) => (await api.send(who, 'GET', '/me/standing')).json();
  function send(who: Account, files: Record<string, Buffer>) {
    const parts = Object.entries(files).flatMap(([name, file]) => [
      Buffer.from(
        `--b\r\nContent-Disposition: form-data; name="${name}"; filename="f.jpg"\r\nContent-Type: image/jpeg\r\n\r\n`,
      ),
      file,
      Buffer.from('\r\n'),
    ]);
    return api.app.inject({
      method: 'PUT',
      url: '/v1/me/age-check',
      headers: { cookie: who.cookie, 'content-type': 'multipart/form-data; boundary=b' },
      payload: Buffer.concat([...parts, Buffer.from('--b--\r\n')]),
    });
  }
  const both = () => ({ document: image, selfie: image });
  const seen = async (id: string) =>
    /name="seen" value="([^"]+)"/.exec((await mod.get(`/edades/${id}`)).body)?.[1] ?? '';
  const decide = async (id: string, verdict: string) =>
    mod.post(`/edades/${id}`, { verdict, seen: await seen(id) });
  const keys = async (who: Account) =>
    (
      await api.db.query('select document_key, selfie_key from age_check where person = $1', [
        who.userId,
      ])
    ).rows[0];
  const queued = async (key: string) =>
    (await api.db.query('select 1 from pending_object_deletion where object_key = $1', [key]))
      .rowCount;

  it('is kept sealed, only moderation sees it, and it goes when it is decided', async () => {
    const { eva, id } = await asked();
    expect((await send(eva, both())).statusCode).toBe(204);
    expect((await state(eva)).ageCheck.state).toBe('sent');
    const { document_key: document } = await keys(eva);
    expect(stored.get(document)?.subarray(0, 2).toString('hex')).not.toBe('ffd8');
    expect((await mod.get()).body).toContain(`/edades/${id}`);
    const page = (await mod.get(`/edades/${id}`)).body;
    for (const secret of ['@x.test', eva.userId, 'Eva', 'Ana']) expect(page).not.toContain(secret);
    const shown = await mod.get(`/edades/${id}/document`);
    expect(shown.rawPayload.subarray(0, 2).toString('hex')).toBe('ffd8');
    expect(shown.headers['cache-control']).toContain('no-store');

    expect((await decide(id, 'adult')).statusCode).toBe(200);
    expect((await state(eva)).state).toBe('good');
    expect(await queued(document)).toBe(1);
    expect((await mod.get(`/edades/${id}/document`)).statusCode).toBe(404);

    // Nobody can hide them again for their age.
    const zoe = await api.person('zoe@x.test', 'Zoe');
    await reportAge(zoe, eva);
    expect((await state(eva)).state).toBe('good');
  });

  it('removes the account of a minor and refuses them for a year', async () => {
    const { eva, id, email } = await asked();
    await send(eva, both());
    const { document_key: document, selfie_key: selfie } = await keys(eva);
    expect((await decide(id, 'minor')).statusCode).toBe(200);
    expect((await api.db.query('select 1 from "user" where id = $1', [eva.userId])).rowCount).toBe(
      0,
    );
    expect([await queued(document), await queued(selfie)]).toEqual([1, 1]);
    await expect(api.signIn(email)).rejects.toThrow();
  });

  it('can be asked for again, and only what was looked at is decided', async () => {
    const { eva, id } = await asked();
    await send(eva, both());
    const first = await seen(id);
    const { document_key: before } = await keys(eva);
    await send(eva, both());
    expect(await queued(before)).toBe(1);
    expect((await mod.post(`/edades/${id}`, { verdict: 'minor', seen: first })).statusCode).toBe(
      409,
    );
    expect((await decide(id, '')).statusCode).toBe(400);
    expect((await decide(id, 'again')).statusCode).toBe(200);
    expect((await state(eva)).ageCheck.state).toBe('asked');
    expect((await state(eva)).state).toBe('hidden');
    expect((await send(eva, both())).statusCode).toBe(204);
  });

  it('takes only two photos, from whoever was asked', async () => {
    const { eva, ana } = await asked();
    const code = async (who: Account, files: Record<string, Buffer>) => {
      const answer = await send(who, files);
      return [answer.statusCode, answer.json().code];
    };
    expect(await code(ana, both())).toEqual([409, 'NOT_ASKED']);
    expect(await code(eva, { document: image })).toEqual([400, 'NOT_A_PHOTO']);
    expect(await code(eva, { document: image, selfie: Buffer.from('no') })).toEqual([
      400,
      'NOT_A_PHOTO',
    ]);
    const huge = Buffer.alloc(11 * 1024 * 1024, 1);
    expect(await code(eva, { document: huge, selfie: image })).toEqual([400, 'PHOTO_TOO_LARGE']);
    expect((await state(eva)).ageCheck.state).toBe('asked');
  });

  it('is not seen nor decided by whoever reported them', async () => {
    const { eva, id } = await asked(mod.account);
    await send(eva, both());
    expect((await mod.get()).body).not.toContain(id);
    expect((await mod.get(`/edades/${id}`)).statusCode).toBe(404);
    expect((await mod.get(`/edades/${id}/selfie`)).statusCode).toBe(404);
    const { document_key: document } = await keys(eva);
    const answer = await mod.post(`/edades/${id}`, { verdict: 'adult', seen: document });
    expect(answer.statusCode).toBe(409);
  });

  it('after 14 days: who did not answer leaves, who did is asked again', async () => {
    const silent = await asked();
    const waiting = await asked();
    const intime = await asked();
    await send(waiting.eva, both());
    const { document_key: document } = await keys(waiting.eva);
    await api.db.query(
      `update age_check set expires_at = now() - interval '1 minute' where person = any($1)`,
      [[silent.eva.userId, waiting.eva.userId]],
    );
    await api.app.get(CleanUp, { strict: false }).execute();
    const left = await api.db.query('select id from "user" where id = any($1)', [
      [silent, waiting, intime].map(({ eva }) => eva.userId),
    ]);
    expect(left.rows.map(({ id }) => id).sort()).toEqual(
      [waiting.eva.userId, intime.eva.userId].sort(),
    );
    await expect(api.signIn(silent.email)).rejects.toThrow();
    expect((await state(waiting.eva)).ageCheck.state).toBe('asked');
    expect(await queued(document)).toBe(1);
  });
});
