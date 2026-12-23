import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CleanupTimer } from '../src/modules/encounters/adapters/cleanup-timer';
import { fitsSchema } from './contract';
import { type Account, startMeetingApp } from './meeting-app';

const DAY = 24 * 60 * 60_000;

describe('secret marks', () => {
  let api: Awaited<ReturnType<typeof startMeetingApp>>;
  beforeAll(async () => {
    api = await startMeetingApp();
  });
  afterAll(() => api?.stop());

  const mark = (who: Account, id: string) => api.send(who, 'PUT', `/nearby/${id}/mark`);
  const unmark = (who: Account, id: string) => api.send(who, 'DELETE', `/nearby/${id}/mark`);
  const marks = async (who: Account) => (await api.send(who, 'GET', '/marks')).json().marks;
  /** Two who have met, both with the second chance on. */
  const met = async (name: string) => {
    const ana = await api.person(`${name}-a@x.test`, 'Ana');
    const bea = await api.person(`${name}-b@x.test`, 'Bea');
    await api.secondChance(ana);
    await api.secondChance(bea);
    return { ana, bea, id: await api.meet(ana, bea) };
  };
  /** That many more marks, on people made up in the database. */
  const fill = (who: Account, count: number) =>
    api.db.query(
      `with made as (
         insert into "user" (id, name, email)
         select gen_random_uuid(), '', gen_random_uuid() from generate_series(1, $2::int) returning id
       ) insert into mark (marker, person, expires_at) select $1, id, now() + interval '9 days' from made`,
      [who.userId, count],
    );

  it('are only for someone in «Cerca», and taking one away leaves nothing', async () => {
    const { ana, bea, id } = await met('mark');
    expect((await mark(ana, id)).statusCode).toBe(204);
    const [card] = await api.cards(ana);
    expect(card).toMatchObject({ name: 'Bea', marked: true });
    expect(fitsSchema('NearbyPerson', card)).toEqual({ ok: true, errors: 'No errors' });
    expect(await api.cards(bea)).toMatchObject([{ name: 'Ana', marked: false }]);

    expect((await unmark(ana, id)).statusCode).toBe(204);
    expect(await api.cards(ana)).toMatchObject([{ marked: false }]);
    expect(await marks(ana)).toEqual([]);

    const other = await api.person('mark-c@x.test');
    await api.secondChance(other);
    for (const wrong of [id, randomUUID(), 'x']) {
      const answers = [await mark(other, wrong), await unmark(other, wrong)];
      for (const { statusCode, body } of answers) {
        expect([statusCode, body]).toEqual([404, '{"code":"NOT_FOUND"}']);
      }
    }
  });

  it('are not for someone taken out of «Cerca», looked at by both, or met over a day ago', async () => {
    const taken = await met('taken');
    await api.send(taken.ana, 'PUT', `/nearby/${taken.id}/dismissal`);
    const joined = await met('joined');
    await api.join(joined.ana, joined.bea);
    const old = await met('old');
    await api.meet(old.ana, old.bea, 25);
    for (const { ana, id } of [taken, joined, old]) {
      expect((await mark(ana, id)).statusCode).toBe(404);
    }
  });

  it('need the second chance on', async () => {
    const { ana, id } = await met('off');
    await api.secondChance(ana, false);
    const refused = await mark(ana, id);
    expect([refused.statusCode, refused.json()]).toEqual([409, { code: 'SECOND_CHANCE_OFF' }]);
    expect(await marks(ana)).toEqual([]);
  });

  it('last 90 days, and marking again does not make them last longer', async () => {
    const { ana, id } = await met('again');
    await mark(ana, id);
    const [first] = await marks(ana);
    expect(fitsSchema('Marks', { marks: [first] })).toEqual({ ok: true, errors: 'No errors' });
    expect((Date.parse(first.expiresAt) - Date.now()) / DAY).toBeCloseTo(90, 2);
    expect((await mark(ana, id)).statusCode).toBe(204);
    expect(await marks(ana)).toMatchObject([{ id: first.id, expiresAt: first.expiresAt }]);
  });

  it('are 20 at most, also from two phones at once, and one that is over leaves room', async () => {
    const { ana, bea, id } = await met('full');
    const cat = await api.person('full-c@x.test', 'Cat');
    const other = await api.meet(ana, cat);
    await fill(ana, 19);
    const both = await Promise.all([mark(ana, id), mark(ana, other)]);
    expect(both.map(({ statusCode }) => statusCode).sort()).toEqual([204, 409]);
    expect(both.find(({ statusCode }) => statusCode === 409)?.json()).toEqual({
      code: 'TOO_MANY_MARKS',
    });
    const { rowCount } = await api.db.query('select 1 from mark where marker = $1', [ana.userId]);
    expect(rowCount).toBe(20);
    // The one already marked is not one more.
    const [done, left] = both[0].statusCode === 204 ? [id, other] : [other, id];
    expect((await mark(ana, done)).statusCode).toBe(204);

    await api.db.query(
      `update mark set expires_at = now() - interval '1 second'
       where marker = $1 and person not in ($2, $3)`,
      [ana.userId, bea.userId, cat.userId],
    );
    expect(await marks(ana)).toHaveLength(1);
    expect((await mark(ana, left)).statusCode).toBe(204);
  });

  it('can be put again once over, for another 90 days', async () => {
    const { ana, id } = await met('over');
    await mark(ana, id);
    await api.db.query(
      `update mark set expires_at = now() - interval '1 second' where marker = $1`,
      [ana.userId],
    );
    expect(await marks(ana)).toEqual([]);
    expect(await api.cards(ana)).toMatchObject([{ marked: false }]);
    await mark(ana, id);
    const [mine] = await marks(ana);
    expect((Date.parse(mine.expiresAt) - Date.now()) / DAY).toBeCloseTo(90, 2);
  });

  it('are listed only to whoever put them, and taken away one by one', async () => {
    const { ana, bea, id } = await met('list');
    await mark(ana, id);
    const [mine] = await marks(ana);
    expect(Object.keys(mine).sort()).toEqual(['expiresAt', 'id', 'name', 'ticket']);
    expect(mine.name).toBe('Bea');
    expect(await marks(bea)).toEqual([]);

    // Someone else's is not touched, and the answer does not say so.
    expect((await api.send(bea, 'DELETE', `/marks/${mine.id}`)).statusCode).toBe(204);
    expect(await marks(ana)).toHaveLength(1);
    for (const one of [mine.id, mine.id, 'x']) {
      expect((await api.send(ana, 'DELETE', `/marks/${one}`)).statusCode).toBe(204);
    }
    expect(await marks(ana)).toEqual([]);
  });

  it('still list someone who no longer fits, so as not to tell that they changed', async () => {
    const { ana, bea, id } = await met('fits');
    await mark(ana, id);
    await api.db.query(`update preference set seeks = '{man}' where user_id = $1`, [bea.userId]);
    expect(await api.cards(ana)).toEqual([]);
    expect(await marks(ana)).toMatchObject([{ name: 'Bea' }]);
  });

  it('allow blocking and reporting from the list', async () => {
    for (const [path, more] of [
      ['/blocks', {}],
      ['/reports', { reason: 'harassment' }],
    ] as const) {
      const { ana, bea, id } = await met(path.slice(1));
      await mark(ana, id);
      await mark(bea, id);
      const [{ ticket }] = await marks(ana);
      expect((await api.send(ana, 'POST', path, { ticket, ...more })).statusCode).toBe(204);
      expect(await marks(ana)).toEqual([]);
      expect(await marks(bea)).toEqual([]);
    }
  });

  it('are all erased by turning it off, even while marking (SC-005)', async () => {
    const { ana, id } = await met('race');
    for (let n = 0; n < 15; n += 1) {
      await api.secondChance(ana);
      await Promise.all([mark(ana, id), api.secondChance(ana, false), mark(ana, id)]);
      expect(await marks(ana)).toEqual([]);
    }
  });

  it('are erased from the database once over, unless they are about to be told', async () => {
    const plain = await met('plain');
    const waiting = await met('waiting');
    for (const { ana, bea, id } of [plain, waiting]) {
      await mark(ana, id);
      await mark(bea, id);
    }
    const pair = [waiting.ana.userId, waiting.bea.userId].sort((a, b) => (a < b ? -1 : 1));
    await api.db.query('insert into reunion values ($1, $2, now(), now())', pair);
    await api.db.query(`update mark set expires_at = now() - interval '1 second'`);
    await api.app.get(CleanupTimer, { strict: false }).run();
    const { rows } = await api.db.query('select marker from mark order by marker collate "C"');
    expect(rows.map(({ marker }) => marker)).toEqual(pair);
  });

  it('do not outlive a block or a mutual look that came while marking', async () => {
    const blocked = await met('while-blocked');
    const joined = await met('while-joined');
    await api.db.query(
      `insert into block (blocker, blocked, blocked_hash) values ($1, $2, 'while')`,
      [blocked.bea.userId, blocked.ana.userId],
    );
    await api.join(joined.ana, joined.bea);
    for (const { ana, bea } of [blocked, joined]) {
      await api.db.query(`insert into mark values (default, $1, $2, now() + interval '90 days')`, [
        ana.userId,
        bea.userId,
      ]);
    }
    await api.app.get(CleanupTimer, { strict: false }).run();
    const { rowCount } = await api.db.query('select 1 from mark where marker in ($1, $2)', [
      blocked.ana.userId,
      joined.ana.userId,
    ]);
    expect(rowCount).toBe(0);
  });
});
