import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CleanupTimer } from '../src/modules/encounters/adapters/cleanup-timer';
import { MoveLooks } from '../src/modules/encounters/application/move-looks';
import {
  Unavailable,
  VISIBILITY_STORE,
  type VisibilityStore,
} from '../src/modules/encounters/application/ports';
import { fitsSchema } from './contract';
import { type Account, startMeetingApp } from './meeting-app';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe('looks', () => {
  let api: Awaited<ReturnType<typeof startMeetingApp>>;
  let everyMinute: MoveLooks;

  beforeAll(async () => {
    api = await startMeetingApp();
    everyMinute = api.app.get(MoveLooks, { strict: false });
  });
  afterAll(() => api?.stop());
  beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'] }));
  afterEach(() => void vi.useRealTimers());

  const pass = (ms: number) => vi.setSystemTime(Date.now() + ms);
  const pair = async (name: string) =>
    [
      await api.person(`${name}-a@x.test`, 'Ana'),
      await api.person(`${name}-b@x.test`, 'Bea'),
    ] as const;
  const look = async (from: Account, coincidence: string, when = 'now') =>
    (await api.send(from, 'PUT', `/nearby/${coincidence}/look`, { when })).statusCode;
  const answer = (who: Account, id: string | undefined, how: 'acceptance' | 'pass') =>
    api.send(who, 'PUT', `/looks/received/${id}/${how}`);
  const counts = async (who: Account) => (await api.send(who, 'GET', '/looks')).json();
  /** Who has met this person, and the coincidence. */
  const meets = async (who: Account, name: string) => {
    const other = await api.person(`${name}@x.test`, name);
    return [other, await api.meet(who, other)] as const;
  };

  describe('sending one', () => {
    it('reaches the other at once, once, and says nothing of them', async () => {
      const [ana, bea] = await pair('send');
      const id = await api.meet(ana, bea);
      expect((await api.cards(ana))[0]).toMatchObject({ looked: false });
      const sent = await api.send(ana, 'PUT', `/nearby/${id}/look`, { when: 'now' });
      expect([sent.statusCode, sent.body]).toEqual([204, '']);
      expect(await look(ana, id)).toBe(204);
      expect(await counts(ana)).toEqual({ received: 0, mutual: 0, unreadChats: 0, left: 4 });
      expect(await counts(bea)).toEqual({ received: 1, mutual: 0, unreadChats: 0, left: 5 });
      expect(fitsSchema('Looks', await counts(bea)).errors).toBe('No errors');
      const [received] = await api.looks(bea, 'received');
      expect(fitsSchema('Person', received).errors).toBe('No errors');
      expect(received).toMatchObject({ name: 'Ana' });
      expect(await api.looks(ana, 'sent')).toEqual([expect.objectContaining({ name: 'Bea' })]);
      const card = (await api.send(ana, 'GET', '/nearby')).json();
      expect(fitsSchema('Nearby', card).errors).toBe('No errors');
      expect(card.people[0].looked).toBe(true);
      expect((await api.cards(bea))[0]).toMatchObject({ looked: false });
    });

    it('needs a coincidence in force, someone who fits and a body with nothing else', async () => {
      const [ana, bea] = await pair('refused');
      const id = await api.meet(ana, bea);
      for (const body of [{}, { when: 'later' }, { when: 'now', text: 'Hola' }]) {
        const refused = await api.send(ana, 'PUT', `/nearby/${id}/look`, body);
        expect([refused.statusCode, refused.json()]).toEqual([400, { code: 'INVALID_LOOK' }]);
      }
      const other = await api.person('refused-c@x.test');
      expect(await look(other, id)).toBe(404);
      expect([await look(ana, randomUUID()), await look(ana, 'x')]).toEqual([404, 404]);
      await api.send(ana, 'PUT', `/nearby/${id}/dismissal`);
      expect(await look(ana, id)).toBe(404);
      await api.send(ana, 'DELETE', `/nearby/${id}/dismissal`);
      await api.meet(ana, bea, 25);
      expect(await look(ana, id)).toBe(404);
      expect(await counts(ana)).toEqual({ received: 0, mutual: 0, unreadChats: 0, left: 5 });
    });

    it('stops at five in 24 hours, says when the next comes, and gives none back', async () => {
      const ana = await api.person('five@x.test', 'Ana');
      const met = [];
      for (const n of [1, 2, 3, 4, 5, 6, 7]) met.push(await meets(ana, `five-${n}`));
      const first = Date.now();
      for (const [, id] of met.slice(0, 5)) {
        expect(await look(ana, id)).toBe(204);
        pass(MINUTE);
      }
      const [sixth] = met.slice(5);
      const refused = await api.send(ana, 'PUT', `/nearby/${sixth?.[1]}/look`, { when: 'now' });
      expect([refused.statusCode, refused.json()]).toEqual([429, { code: 'NO_LOOKS_LEFT' }]);
      expect(await api.looks(sixth?.[0] as Account, 'received')).toEqual([]);
      const none = await counts(ana);
      expect(none.left).toBe(0);
      expect(Math.abs(Date.parse(none.nextAt) - (first + DAY))).toBeLessThan(5_000);
      expect(fitsSchema('Looks', none).errors).toBe('No errors');

      // Neither blocking, nor the other deleting the account, nor disappearing.
      const [sent] = await api.looks(ana, 'sent');
      await api.send(ana, 'POST', '/blocks', { ticket: sent?.ticket });
      await api.send(met[0]?.[0] as Account, 'DELETE', '/me');
      expect((await counts(ana)).left).toBe(0);

      vi.setSystemTime(first + DAY + 1_000);
      expect(await counts(ana)).toMatchObject({ left: 1 });
    });

    it('stops at five from two phones at once', async () => {
      const ana = await api.person('phones@x.test', 'Ana');
      const ids: string[] = [];
      for (let n = 0; n < 8; n += 1) ids.push((await meets(ana, `phones-${n}`))[1]);
      const answers = await Promise.all(ids.map((id) => look(ana, id)));
      expect(answers.filter((status) => status === 204)).toHaveLength(5);
      expect(answers.filter((status) => status === 429)).toHaveLength(3);
      expect(await api.looks(ana, 'sent')).toHaveLength(5);
    });

    it('cannot be repeated for 30 days, and then only if they meet again', async () => {
      const [ana, bea] = await pair('again');
      const id = await api.meet(ana, bea);
      await look(ana, id);
      pass(5 * DAY);
      await api.meet(ana, bea, -5 * 24);
      expect((await api.cards(ana))[0]).toMatchObject({ looked: true });
      expect(await look(ana, id)).toBe(204);
      expect(await counts(ana)).toMatchObject({ left: 5 });
      expect(await api.looks(bea, 'received')).toEqual([]);
      // The other one can.
      expect((await api.cards(bea))[0]).toMatchObject({ looked: false });

      pass(25 * DAY + MINUTE);
      expect(await look(ana, id)).toBe(404);
      await api.meet(ana, bea, -30 * 24 - 1);
      expect((await api.cards(ana))[0]).toMatchObject({ looked: false });
      expect(await look(ana, id)).toBe(204);
      expect(await api.looks(bea, 'received')).toHaveLength(1);
    });
  });

  describe('once apart', () => {
    let store: VisibilityStore;
    beforeAll(() => {
      store = api.app.get(VISIBILITY_STORE, { strict: false });
    });
    afterEach(() => void vi.restoreAllMocks());

    const minutes = async (count: number) => {
      for (let n = 0; n < count; n += 1) {
        pass(MINUTE);
        await everyMinute.execute();
      }
    };
    const together = (yes: boolean) =>
      vi.spyOn(store, 'togetherNow').mockImplementation(async (pairs) => pairs.map(() => yes));

    it('arrives after 15 minutes in a row, which start again if they meet', async () => {
      const [ana, bea] = await pair('apart');
      const id = await api.meet(ana, bea);
      together(true);
      expect(await look(ana, id, 'apart')).toBe(204);
      await minutes(40);
      expect(await counts(bea)).toMatchObject({ received: 0 });
      together(false);
      await minutes(10);
      together(true);
      await minutes(1);
      together(false);
      await minutes(14);
      expect(await api.looks(bea, 'received')).toEqual([]);
      expect(await api.looks(ana, 'sent')).toHaveLength(1);
      await minutes(1);
      expect(await api.looks(bea, 'received')).toHaveLength(1);
    });

    it('arrives after 24 hours even if they are still together', async () => {
      const [ana, bea] = await pair('trip');
      await look(ana, await api.meet(ana, bea), 'apart');
      together(true);
      for (let n = 0; n < 144; n += 1) {
        expect(await api.looks(bea, 'received')).toEqual([]);
        pass(10 * MINUTE);
        await everyMinute.execute();
      }
      expect(await api.looks(bea, 'received')).toHaveLength(1);
    }, 60_000);

    it('waits while it cannot be known, and arrives if they are hidden', async () => {
      const [ana, bea] = await pair('unknown');
      await look(ana, await api.meet(ana, bea), 'apart');
      vi.spyOn(store, 'togetherNow').mockRejectedValue(new Unavailable());
      await minutes(20);
      expect(await api.looks(bea, 'received')).toEqual([]);
      vi.restoreAllMocks();
      // The real store: neither of them is visible.
      await minutes(15);
      expect(await api.looks(bea, 'received')).toHaveLength(1);
    });
  });

  describe('answering one', () => {
    it('makes it mutual for both at once, and spends none', async () => {
      const [ana, bea] = await pair('yes');
      await look(ana, await api.meet(ana, bea));
      // Longer than «Cerca» lasts.
      pass(2 * DAY);
      const [received] = await api.looks(bea, 'received');
      const accepted = await answer(bea, received?.id, 'acceptance');
      expect(accepted.statusCode).toBe(200);
      expect(fitsSchema('MutualPerson', accepted.json()).errors).toBe('No errors');
      expect(accepted.json()).toMatchObject({ name: 'Ana', new: false });
      expect((await answer(bea, received?.id, 'acceptance')).json().id).toBe(accepted.json().id);
      expect(await counts(bea)).toEqual({ received: 0, mutual: 0, unreadChats: 0, left: 5 });
      expect(await counts(ana)).toMatchObject({ received: 0, mutual: 1 });
      const [mutual] = await api.looks(ana, 'mutual');
      expect(mutual).toMatchObject({ id: accepted.json().id, name: 'Bea', new: true });
      expect([await api.looks(ana, 'sent'), await api.looks(bea, 'received')]).toEqual([[], []]);
      expect((await api.send(ana, 'PUT', `/looks/mutual/${mutual?.id}/seen`)).statusCode).toBe(204);
      expect(await counts(ana)).toMatchObject({ mutual: 0 });
    });

    it('lets it pass, takes them out of «Cerca», and can be undone', async () => {
      const [ana, bea] = await pair('no');
      await look(ana, await api.meet(ana, bea));
      const [received] = await api.looks(bea, 'received');
      expect((await answer(bea, received?.id, 'pass')).statusCode).toBe(204);
      expect([await api.looks(bea, 'received'), await api.cards(bea)]).toEqual([[], []]);
      expect((await answer(bea, received?.id, 'acceptance')).statusCode).toBe(404);
      await api.send(bea, 'DELETE', `/looks/received/${received?.id}/pass`);
      expect(await api.looks(bea, 'received')).toEqual([
        expect.objectContaining({ id: received?.id }),
      ]);
      expect(await api.cards(bea)).toHaveLength(1);
      expect((await answer(bea, received?.id, 'acceptance')).statusCode).toBe(200);
    });

    it('has three days since it arrives', async () => {
      const [ana, bea] = await pair('late');
      await look(ana, await api.meet(ana, bea), 'apart');
      pass(3 * DAY + 14 * MINUTE);
      const [received] = await api.looks(bea, 'received');
      expect(received).toBeDefined();
      pass(2 * MINUTE);
      expect(await api.looks(bea, 'received')).toEqual([]);
      for (const how of ['acceptance', 'pass'] as const) {
        expect((await answer(bea, received?.id, how)).statusCode).toBe(404);
      }
    });

    it('is only for who received it', async () => {
      const [ana, bea] = await pair('mine');
      await look(ana, await api.meet(ana, bea));
      const [received] = await api.looks(bea, 'received');
      const other = await api.person('mine-c@x.test');
      for (const who of [ana, other]) {
        expect((await answer(who, received?.id, 'acceptance')).statusCode).toBe(404);
        expect((await answer(who, received?.id, 'pass')).statusCode).toBe(404);
        const photo = await api.send(who, 'GET', `/looks/received/${received?.id}/photo`);
        expect(photo.statusCode).toBe(404);
      }
      expect((await api.send(ana, 'GET', '/looks/received?after=x')).statusCode).toBe(400);
    });

    it('is not possible once they stop fitting, one blocks or one leaves', async () => {
      const seeks = (who: Account, whom: string[]) =>
        api.send(who, 'PUT', '/me/seeks', { seeks: whom, consentVersion: '2026-12-22' });
      const [ana, bea] = await pair('gone');
      await look(ana, await api.meet(ana, bea));
      const [received] = await api.looks(bea, 'received');
      await seeks(ana, ['man']);
      expect((await answer(bea, received?.id, 'acceptance')).statusCode).toBe(404);
      expect([await api.looks(bea, 'received'), await api.looks(ana, 'sent')]).toEqual([[], []]);
      await seeks(ana, ['non_binary']);
      await api.send(bea, 'POST', '/reports', { ticket: received?.ticket, reason: 'other' });
      expect((await answer(bea, received?.id, 'acceptance')).statusCode).toBe(404);
      expect(await api.looks(ana, 'sent')).toEqual([]);

      const [cleo, dora] = await pair('left');
      await look(cleo, await api.meet(cleo, dora));
      await api.send(cleo, 'DELETE', '/me');
      expect(await api.looks(dora, 'received')).toEqual([]);
    });
  });

  describe('looking at each other', () => {
    const bothMutual = async (a: Account, b: Account) => {
      const lists = [await api.looks(a, 'mutual'), await api.looks(b, 'mutual')];
      expect(lists.map((list) => list.length)).toEqual([1, 1]);
      expect(lists[0]?.[0]?.id).toBe(lists[1]?.[0]?.id);
      for (const who of [a, b]) {
        expect([await api.looks(who, 'sent'), await api.looks(who, 'received')]).toEqual([[], []]);
        expect(await api.cards(who)).toEqual([]);
      }
    };

    it('needs no answer if both look now, one after the other or at once', async () => {
      const [ana, bea] = await pair('cross');
      const id = await api.meet(ana, bea);
      await look(ana, id);
      await look(bea, id);
      await bothMutual(ana, bea);
      expect([await counts(ana), await counts(bea)]).toEqual([
        { received: 0, mutual: 1, unreadChats: 0, left: 4 },
        { received: 0, mutual: 1, unreadChats: 0, left: 4 },
      ]);
      const [cleo, dora] = await pair('cross-once');
      const other = await api.meet(cleo, dora);
      await Promise.all([look(cleo, other), look(dora, other)]);
      await bothMutual(cleo, dora);
    });

    it('waits for the one that was to arrive once apart, unless it is accepted before', async () => {
      const [ana, bea] = await pair('cross-apart');
      const id = await api.meet(ana, bea);
      await look(ana, id, 'apart');
      await look(bea, id);
      await everyMinute.execute();
      expect(await api.looks(ana, 'mutual')).toEqual([]);
      expect(await api.looks(bea, 'received')).toEqual([]);
      pass(16 * MINUTE);
      await everyMinute.execute();
      await bothMutual(ana, bea);

      const [cleo, dora] = await pair('cross-before');
      const other = await api.meet(cleo, dora);
      await look(cleo, other, 'apart');
      await look(dora, other);
      const [received] = await api.looks(cleo, 'received');
      expect((await answer(cleo, received?.id, 'acceptance')).statusCode).toBe(200);
      await bothMutual(cleo, dora);
    });

    it('does not happen between two who no longer fit', async () => {
      const [ana, bea] = await pair('cross-changed');
      const id = await api.meet(ana, bea);
      await look(ana, id, 'apart');
      await look(bea, id);
      await api.send(ana, 'PUT', '/me/seeks', { seeks: ['man'], consentVersion: '2026-12-22' });
      pass(16 * MINUTE);
      await everyMinute.execute();
      expect(await api.looks(ana, 'mutual')).toEqual([]);
    });

    it('outlives «Cerca», what they look for and disappearing, but not a block or an account', async () => {
      const [ana, bea] = await pair('stay');
      const id = await api.meet(ana, bea);
      await look(ana, id);
      await look(bea, id);
      pass(40 * DAY);
      await api.app.get(CleanupTimer, { strict: false }).run();
      await api.send(ana, 'DELETE', '/me/seeks');
      await api.send(ana, 'DELETE', '/nearby');
      expect(await api.looks(bea, 'mutual')).toHaveLength(1);
      const [mutual] = await api.looks(ana, 'mutual');
      expect((await api.send(ana, 'POST', '/blocks', { ticket: mutual?.ticket })).statusCode).toBe(
        204,
      );
      expect([await api.looks(ana, 'mutual'), await api.looks(bea, 'mutual')]).toEqual([[], []]);
      expect(
        (await api.db.query('select 1 from mutual where id = $1', [mutual?.id])).rowCount,
      ).toBe(0);
      for (const path of ['seen', 'photo']) {
        const method = path === 'seen' ? 'PUT' : 'GET';
        expect(
          (await api.send(bea, method, `/looks/mutual/${mutual?.id}/${path}`)).statusCode,
        ).toBe(404);
      }

      const [cleo, dora] = await pair('stay-left');
      const other = await api.meet(cleo, dora);
      await look(cleo, other);
      await look(dora, other);
      await api.send(cleo, 'DELETE', '/me');
      expect(await api.looks(dora, 'mutual')).toEqual([]);
    });

    it('never beats a block made at the same time', async () => {
      for (let n = 0; n < 6; n += 1) {
        const [ana, bea] = await pair(`race-${n}`);
        await look(ana, await api.meet(ana, bea));
        const [received] = await api.looks(bea, 'received');
        const [sent] = await api.looks(ana, 'sent');
        await Promise.all([
          answer(bea, received?.id, 'acceptance'),
          api.send(ana, 'POST', '/blocks', { ticket: sent?.ticket }),
        ]);
        for (const who of [ana, bea]) {
          for (const list of ['received', 'sent', 'mutual'] as const) {
            expect(await api.looks(who, list)).toEqual([]);
          }
        }
        const left = await api.db.query(
          `select (select count(*) from look where $1 in (sender, recipient))::int
             + (select count(*) from mutual where $1 in (person_a, person_b))::int as rows`,
          [ana.userId],
        );
        expect(left.rows).toEqual([{ rows: 0 }]);
      }
    });

    it('gives one pair if both accept or accept and look at once', async () => {
      const [ana, bea] = await pair('one-pair');
      const id = await api.meet(ana, bea);
      await look(ana, id);
      const [received] = await api.looks(bea, 'received');
      await Promise.all([answer(bea, received?.id, 'acceptance'), look(bea, id)]);
      await bothMutual(ana, bea);
    });
  });

  it('shows the photo to whom each list shows it, and only while it does', async () => {
    const [ana, bea] = await pair('photo');
    for (const who of [ana, bea]) api.photo(who);
    await look(ana, await api.meet(ana, bea));
    const photo = async (who: Account, list: 'received' | 'sent' | 'mutual', id?: string) =>
      (await api.send(who, 'GET', `/looks/${list}/${id}/photo`)).statusCode;
    const [received] = await api.looks(bea, 'received');
    const [sent] = await api.looks(ana, 'sent');
    const seen = await api.send(bea, 'GET', `/looks/received/${received?.id}/photo`);
    expect([seen.statusCode, seen.headers['cache-control']]).toEqual([200, 'private, no-store']);
    expect(await photo(ana, 'sent', sent?.id)).toBe(200);
    expect(await photo(bea, 'sent', sent?.id)).toBe(404);
    await answer(bea, received?.id, 'pass');
    expect([
      await photo(bea, 'received', received?.id),
      await photo(ana, 'sent', sent?.id),
    ]).toEqual([404, 200]);
    await api.send(bea, 'DELETE', `/looks/received/${received?.id}/pass`);
    const pairId = (await answer(bea, received?.id, 'acceptance')).json().id;
    expect([await photo(ana, 'mutual', pairId), await photo(bea, 'mutual', pairId)]).toEqual([
      200, 200,
    ]);
    expect(await photo(ana, 'sent', sent?.id)).toBe(404);
    const other = await api.person('photo-c@x.test');
    expect(await photo(other, 'mutual', pairId)).toBe(404);
  });

  it('erases the pending ones of who disappears from «Cerca»', async () => {
    const [ana, bea] = await pair('vanish');
    const [cleo, id] = await meets(ana, 'vanish-c');
    await look(ana, await api.meet(ana, bea));
    await look(cleo, id);
    expect((await api.send(ana, 'DELETE', '/nearby')).statusCode).toBe(204);
    expect(await counts(ana)).toEqual({ received: 0, mutual: 0, unreadChats: 0, left: 4 });
    expect([await api.looks(ana, 'sent'), await api.looks(bea, 'received')]).toEqual([[], []]);
    // Whoever had looked at her cannot tell.
    expect(await api.looks(cleo, 'sent')).toHaveLength(1);
  });

  it('keeps of an old look only who, whom and when, and for 30 days', async () => {
    const [ana, bea] = await pair('clean');
    await look(ana, await api.meet(ana, bea));
    const [received] = await api.looks(bea, 'received');
    await answer(bea, received?.id, 'pass');
    const clean = () => api.app.get(CleanupTimer, { strict: false }).run();
    const rows = async () =>
      (await api.db.query('select arrives_at, passed from look where sender = $1', [ana.userId]))
        .rows;
    const spent = async () =>
      (await api.db.query('select 1 from look_spent where person = $1', [ana.userId])).rowCount;
    pass(3.9 * DAY);
    await clean();
    expect(await rows()).toEqual([{ arrives_at: expect.any(Date), passed: true }]);
    expect(await spent()).toBe(0);
    pass(0.2 * DAY);
    await clean();
    expect(await rows()).toEqual([{ arrives_at: null, passed: false }]);
    pass(26 * DAY);
    await clean();
    expect(await rows()).toEqual([]);
  });
});
