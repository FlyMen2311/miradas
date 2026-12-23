import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MoveReunions } from '../src/modules/encounters/application/move-reunions';
import {
  COINCIDENCE_STORE,
  type CoincidenceStore,
  Unavailable,
  VISIBILITY_STORE,
  type VisibilityStore,
} from '../src/modules/encounters/application/ports';
import { fitsSchema } from './contract';
import { type Account, startMeetingApp } from './meeting-app';

const MINUTE = 60_000;

/** Two who had marked each other meet again, and are told once they are apart (spec 006, story 2). */
describe('meeting again', () => {
  let api: Awaited<ReturnType<typeof startMeetingApp>>;
  let everyMinute: MoveReunions;
  let coincidences: CoincidenceStore;
  let visible: VisibilityStore;

  beforeAll(async () => {
    api = await startMeetingApp();
    everyMinute = api.app.get(MoveReunions, { strict: false });
    coincidences = api.app.get(COINCIDENCE_STORE, { strict: false });
    visible = api.app.get(VISIBILITY_STORE, { strict: false });
  });
  afterAll(() => api?.stop());
  beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'] }));
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const pass = (minutes: number) => vi.setSystemTime(Date.now() + minutes * MINUTE);
  const minutes = async (count: number) => {
    for (let n = 0; n < count; n += 1) {
      pass(1);
      await everyMinute.execute();
    }
  };
  const together = (yes: boolean) =>
    vi.spyOn(visible, 'togetherNow').mockImplementation(async (pairs) => pairs.map(() => yes));

  /** As a phone does when they have just completed a while together. */
  const coincide = (a: Account, b: Account, hidden?: Account) =>
    coincidences.renew(
      a.userId,
      [b.userId],
      new Date(),
      async (ids) => new Set(ids.filter((id) => id !== hidden?.userId)),
    );
  const nearby = async (who: Account) => (await api.cards(who))[0]?.id;
  const mark = async (who: Account) =>
    expect((await api.send(who, 'PUT', `/nearby/${await nearby(who)}/mark`)).statusCode).toBe(204);
  const mutual = (who: Account) => api.looks(who, 'mutual');
  const waiting = async (a: Account, b: Account) =>
    (
      await api.db.query(
        'select 1 from reunion where person_a in ($1, $2) and person_b in ($1, $2)',
        [a.userId, b.userId],
      )
    ).rowCount;

  /** Two who have met and have the second chance on. */
  const met = async (name: string) => {
    const ana = await api.person(`${name}-a@x.test`, 'Ana');
    const bea = await api.person(`${name}-b@x.test`, 'Bea');
    await api.secondChance(ana);
    await api.secondChance(bea);
    await coincide(ana, bea);
    return [ana, bea] as const;
  };
  /** And who, having marked each other, have met again an hour later. */
  const metAgain = async (name: string) => {
    const [ana, bea] = await met(name);
    await mark(ana);
    await mark(bea);
    pass(60);
    await coincide(bea, ana);
    expect(await waiting(ana, bea)).toBe(1);
    return [ana, bea] as const;
  };

  describe('is noted', () => {
    it('with both marks and after being apart, whoever of the two sends it', async () => {
      const [ana, bea] = await metAgain('noted');
      // Both phones, and again five minutes later: still one.
      await Promise.all([coincide(ana, bea), coincide(bea, ana)]);
      pass(5);
      await coincide(ana, bea);
      expect(await waiting(ana, bea)).toBe(1);
    });

    it('not with only one mark (SC-004)', async () => {
      const [ana, bea] = await met('single');
      await mark(ana);
      pass(60);
      await coincide(ana, bea);
      expect(await waiting(ana, bea)).toBe(0);
      await minutes(20);
      for (const who of [ana, bea]) expect(await mutual(who)).toEqual([]);
    });

    it('not while they are still together, however long', async () => {
      const [ana, bea] = await met('still');
      await mark(ana);
      await mark(bea);
      for (let n = 0; n < 12; n += 1) {
        pass(5);
        await coincide(ana, bea);
      }
      expect(await waiting(ana, bea)).toBe(0);
    });

    it('not if the second mark comes once they have already met again', async () => {
      const [ana, bea] = await met('late');
      await mark(ana);
      pass(60);
      await coincide(ana, bea);
      await mark(bea);
      pass(5);
      await coincide(ana, bea);
      expect(await waiting(ana, bea)).toBe(0);
      // The next time, it is.
      pass(60);
      await coincide(ana, bea);
      expect(await waiting(ana, bea)).toBe(1);
    });

    it('not if one of them is not visible, or a mark is over', async () => {
      const [ana, bea] = await met('hidden');
      await mark(ana);
      await mark(bea);
      pass(60);
      await coincide(ana, bea, bea);
      await coincide(ana, bea, ana);
      expect(await waiting(ana, bea)).toBe(0);
      await api.db.query('update mark set expires_at = $2 where marker = $1', [
        ana.userId,
        new Date(Date.now() - 1000),
      ]);
      await coincide(ana, bea);
      expect(await waiting(ana, bea)).toBe(0);
    });

    it('also when the coincidence of the first time was already erased', async () => {
      const [ana, bea] = await met('days');
      await mark(ana);
      await mark(bea);
      pass(3 * 24 * 60);
      await coincidences.forgetExpired(new Date());
      await coincide(ana, bea);
      expect(await waiting(ana, bea)).toBe(1);
    });
  });

  describe('is told', () => {
    it('to both at once, after 15 minutes apart that start again if they meet', async () => {
      const [ana, bea] = await metAgain('told');
      together(true);
      await minutes(40);
      together(false);
      await minutes(10);
      together(true);
      await minutes(1);
      together(false);
      await minutes(14);
      for (const who of [ana, bea]) expect(await mutual(who)).toEqual([]);
      await minutes(1);
      for (const [who, name] of [
        [ana, 'Bea'],
        [bea, 'Ana'],
      ] as const) {
        const [pair, ...more] = await mutual(who);
        expect(more).toEqual([]);
        expect(pair).toMatchObject({ name, new: true, again: true });
        expect(fitsSchema('MutualPerson', pair)).toEqual({ ok: true, errors: 'No errors' });
        expect((await api.send(who, 'GET', '/looks')).json()).toMatchObject({ mutual: 1 });
        expect((await api.send(who, 'GET', '/marks')).json()).toEqual({ marks: [] });
      }
      expect(await waiting(ana, bea)).toBe(0);
    });

    it('a day later at most, even if they are still together', async () => {
      const [ana, bea] = await metAgain('day');
      together(true);
      await minutes(24 * 60 - 1);
      expect(await mutual(ana)).toEqual([]);
      await minutes(1);
      for (const who of [ana, bea]) expect(await mutual(who)).toMatchObject([{ again: true }]);
    }, 60_000);

    it('later when it cannot be known whether they are together', async () => {
      const [ana] = await metAgain('unknown');
      vi.spyOn(visible, 'togetherNow').mockRejectedValue(new Unavailable());
      await minutes(30);
      expect(await mutual(ana)).toEqual([]);
      together(false);
      await minutes(15);
      expect(await mutual(ana)).toHaveLength(1);
    });

    it('not if they no longer fit, and the marks stay for another time', async () => {
      const [ana, bea] = await metAgain('fits');
      together(false);
      await api.db.query(`update preference set seeks = '{man}' where user_id = $1`, [bea.userId]);
      await minutes(16);
      expect(await waiting(ana, bea)).toBe(0);
      for (const who of [ana, bea]) {
        expect(await mutual(who)).toEqual([]);
        expect((await api.send(who, 'GET', '/marks')).json().marks).toHaveLength(1);
      }
    });

    it('also if a mark has only run out meanwhile', async () => {
      const [ana, bea] = await metAgain('ran');
      together(false);
      await api.db.query('update mark set expires_at = $2 where marker = $1', [
        ana.userId,
        new Date(Date.now() - 1000),
      ]);
      await minutes(15);
      for (const who of [ana, bea]) expect(await mutual(who)).toHaveLength(1);
    });
  });

  describe('is told to neither if, before that, one', () => {
    const ticketOf = async (who: Account) =>
      (await api.send(who, 'GET', '/marks')).json().marks[0].ticket;
    const changes: Record<string, (who: Account) => Promise<unknown>> = {
      'takes the mark away': async (who) =>
        api.send(who, 'DELETE', `/nearby/${await nearby(who)}/mark`),
      'turns it off': (who) => api.secondChance(who, false),
      'takes the other out of «Cerca»': async (who) =>
        api.send(who, 'PUT', `/nearby/${await nearby(who)}/dismissal`),
      blocks: async (who) => api.send(who, 'POST', '/blocks', { ticket: await ticketOf(who) }),
      reports: async (who) =>
        api.send(who, 'POST', '/reports', { ticket: await ticketOf(who), reason: 'harassment' }),
    };
    it.each(Object.keys(changes))('%s', async (name) => {
      const [ana, bea] = await metAgain(name.replaceAll(/\W/g, ''));
      together(false);
      await minutes(5);
      await changes[name]?.(ana);
      expect(await waiting(ana, bea)).toBe(0);
      await minutes(20);
      for (const who of [ana, bea]) expect(await mutual(who)).toEqual([]);
    });
  });

  it('is told once if they are told and blocked at the same time, and then it ends', async () => {
    for (let n = 0; n < 8; n += 1) {
      const [ana, bea] = await metAgain(`clash${n}`);
      together(false);
      await minutes(14);
      const { ticket } = (await api.send(ana, 'GET', '/marks')).json().marks[0];
      pass(1);
      const [, block] = await Promise.all([
        everyMinute.execute(),
        api.send(ana, 'POST', '/blocks', { ticket }),
      ]);
      expect(block.statusCode).toBe(204);
      const left = await api.db.query(
        'select 1 from mutual where person_a in ($1, $2) and person_b in ($1, $2)',
        [ana.userId, bea.userId],
      );
      expect(left.rowCount).toBe(0);
    }
  });

  it('lets them write, see it once, and end the contact (FR-013)', async () => {
    const [ana, bea] = await metAgain('after');
    together(false);
    await minutes(15);
    const [pair] = await mutual(ana);
    const sent = await api.send(
      ana,
      'PUT',
      `/chats/${pair?.id}/messages/0b8f1f0e-6a53-4d1f-9f5c-5d1c5a3f0001`,
      { text: 'Hola' },
    );
    expect(sent.statusCode).toBeLessThan(300);
    expect((await api.send(bea, 'GET', `/chats/${pair?.id}/messages`)).body).toContain('Hola');
    expect((await api.send(ana, 'DELETE', `/chats/${pair?.id}`)).statusCode).toBe(204);
    for (const who of [ana, bea]) expect(await mutual(who)).toEqual([]);
  });

  it('is no longer needed if they look at each other first', async () => {
    const [ana, bea] = await metAgain('looked');
    together(false);
    for (const who of [ana, bea]) {
      await api.send(who, 'PUT', `/nearby/${await nearby(who)}/look`, { when: 'now' });
    }
    expect(await waiting(ana, bea)).toBe(0);
    await minutes(20);
    for (const who of [ana, bea]) expect(await mutual(who)).toMatchObject([{ again: false }]);
  });
});
