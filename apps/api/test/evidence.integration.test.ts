import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { aesSeal } from '../src/modules/moderation/adapters/aes-seal';
import { CleanUp } from '../src/modules/moderation/application/clean-up';
import { startMeetingApp } from './meeting-app';
import { startModerator } from './moderator';

describe('keeping proof for the authorities (spec 007, FR-016)', () => {
  let api: Awaited<ReturnType<typeof startMeetingApp>>;
  let mod: Awaited<ReturnType<typeof startModerator>>;
  beforeAll(async () => {
    api = await startMeetingApp();
    mod = await startModerator(api, 'mod@x.test');
  });
  afterAll(() => api?.stop());

  let turn = 0;
  async function reported() {
    const name = `k${++turn}`;
    const eva = await api.person(`${name}-e@x.test`, 'Eva');
    const ana = await api.person(`${name}-a@x.test`, 'Ana');
    api.photo(eva);
    await api.meet(ana, eva);
    const [card] = await api.cards(ana);
    const body = { ticket: card?.ticket, reason: 'other', text: 'Es muy grave' };
    await api.send(ana, 'POST', '/reports', body);
    const { rows } = await api.db.query('select id from report where reported = $1', [eva.userId]);
    return { eva, ana, id: rows[0].id as string, email: `${name}-e@x.test` };
  }
  const keep = (id: string, more = {}) =>
    mod.post(`/denuncias/${id}/conservar`, { reports: id, sure: 'yes', ...more });

  it('suspends, removes the photo and keeps everything sealed until it is told', async () => {
    const { eva, ana, id, email } = await reported();
    expect((await keep(id)).statusCode).toBe(200);
    const standing = (await api.send(eva, 'GET', '/me/standing')).json();
    expect(standing.state).toBe('suspended');
    // Knowing why could spoil the investigation.
    expect(JSON.stringify(standing)).not.toMatch(/menor|autoridad|underage/);
    const photos = await api.db.query('select 1 from photo where user_id = $1', [eva.userId]);
    expect(photos.rowCount).toBe(0);

    const { rows } = await api.db.query('select id, content from kept_evidence where report = $1', [
      id,
    ]);
    const [{ id: proof, content }] = rows;
    expect(content).not.toContain(email);
    const opened = aesSeal(api.config.IDENTITY_HASH_KEY, 'evidence').open(content);
    const told = JSON.parse(opened);
    expect(told.person).toMatchObject({ email, name: 'Eva' });
    expect(told.reports[0].text).toBe('Es muy grave');
    expect(Buffer.from(told.photo, 'base64').toString()).toBe(eva.userId);
    expect(opened).not.toContain(ana.userId);

    // Neither the cleanup nor deleting the account takes it.
    await api.db.query('delete from "user" where id = $1', [eva.userId]);
    await api.app.get(CleanUp, { strict: false }).execute();
    expect((await mod.get()).body).toContain(proof);
    await expect(
      api.db.query('delete from kept_evidence where id = $1', [proof]),
    ).rejects.toThrow();

    expect((await mod.post(`/pruebas/${proof}`, { reference: ' ' })).statusCode).toBe(400);
    expect((await mod.post(`/pruebas/${proof}`, { reference: 'ABC-1' })).statusCode).toBe(200);
    expect((await mod.post(`/pruebas/${proof}`, { reference: 'ABC-2' })).statusCode).toBe(409);
    expect((await mod.get()).body).not.toContain(proof);
  });

  it('does nothing without confirming, nor on something else than what was read', async () => {
    const { eva, id } = await reported();
    expect((await keep(id, { sure: '' })).statusCode).toBe(400);
    expect((await keep(id, { reports: `${id},${id}` })).statusCode).toBe(409);
    expect((await api.send(eva, 'GET', '/me/standing')).json().state).toBe('good');
    const both = await Promise.all([keep(id), keep(id)]);
    expect(both.map(({ statusCode }) => statusCode).sort()).toEqual([200, 409]);
    const { rowCount } = await api.db.query('select 1 from kept_evidence where report = $1', [id]);
    expect(rowCount).toBe(1);
  });

  it('forgets what time ended, and nothing else', async () => {
    const { eva } = await reported();
    const add = (note: string, expires: string) =>
      api.db.query(
        `insert into measure (person, person_hash, kind, rule, note, expires_at)
         values ($1, 'h', 'warning', 'other', $2, now() + $3::interval)`,
        [eva.userId, note, expires],
      );
    await add('old', '-1 day');
    await add('new', '1 day');
    await api.app.get(CleanUp, { strict: false }).execute();
    const { rows } = await api.db.query('select note from measure where person = $1', [eva.userId]);
    expect(rows).toEqual([{ note: 'new' }]);
  });
});
