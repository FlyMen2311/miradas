import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Account } from './meeting-app';
import { startTellingApp } from './telling-app';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const LOOK = 'Alguien te ha mirado';
const MUTUAL = 'Os habéis mirado';
const MESSAGE = 'Tienes un mensaje nuevo';
const MET = 'Has coincidido con alguien';
const ACCOUNT = 'Hay novedades sobre tu cuenta';

describe('notices with the app closed (spec 008)', () => {
  let api: Awaited<ReturnType<typeof startTellingApp>>;
  beforeAll(async () => {
    api = await startTellingApp();
  });
  afterAll(() => api?.stop());
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    api.beside();
    api.positions(true);
    await api.db.query('delete from notice');
  });
  afterEach(() => void vi.useRealTimers());

  const pass = (ms: number) => vi.setSystemTime(Date.now() + ms);
  /** Two people; the phone of each is called like them. */
  const pair = async (name: string) => {
    const ana = await api.person(`${name}-ana@x.test`, 'Ana');
    const bea = await api.person(`${name}-bea@x.test`, 'Bea');
    await api.register(ana, `${name}-ana`);
    await api.register(bea, `${name}-bea`);
    return [ana, bea] as const;
  };
  const lookAt = async (from: Account, to: Account, when = 'now') => {
    const id = await api.meet(from, to);
    // Of the coincidence nothing, here.
    await api.db.query(`delete from notice where kind = 'coincidence'`);
    expect((await api.send(from, 'PUT', `/nearby/${id}/look`, { when })).statusCode).toBe(204);
  };
  const write = async (from: Account, chat: string, text = 'Hola') =>
    (await api.send(from, 'PUT', `/chats/${chat}/messages/${randomUUID()}`, { text })).statusCode;

  describe('looks and messages (story 1)', () => {
    it('tells of a look once, and of both having looked', async () => {
      const [ana, bea] = await pair('look');
      await lookAt(ana, bea);
      expect(await api.told('look-bea')).toEqual([LOOK]);
      expect(await api.told('look-bea')).toEqual([]);
      const [received] = await api.looks(bea, 'received');
      await api.send(bea, 'PUT', `/looks/received/${received?.id}/acceptance`);
      expect(await api.told('look-ana')).toEqual([MUTUAL]);
      expect(api.push.received[0]?.data).toEqual({ kind: 'mutual', chat: expect.any(String) });
    });

    it('never tells before the look arrives, however long they stay together (FR-005)', async () => {
      const [ana, bea] = await pair('apart');
      await lookAt(ana, bea, 'apart');
      expect(await api.told('apart-bea')).toEqual([]);
      pass(14 * MINUTE);
      await api.db.query(`update look set arrives_at = $1 where recipient = $2`, [
        new Date(Date.now() + 15 * MINUTE),
        bea.userId,
      ]);
      pass(14 * MINUTE);
      expect(await api.told('apart-bea')).toEqual([]);
      pass(2 * MINUTE);
      expect(await api.told('apart-bea')).toEqual([LOOK]);
    });

    it('tells of ten messages in a single notice, and not of those already read (SC-004)', async () => {
      const [ana, bea] = await pair('ten');
      const chat = await api.join(ana, bea);
      await api.run();
      for (let at = 0; at < 10; at += 1) expect(await write(ana, chat)).toBe(200);
      expect(await api.told('ten-bea')).toEqual([MESSAGE]);
      expect(await api.told('ten-ana')).toEqual([]);
      expect(api.push.received).toEqual([]);
      await write(bea, chat);
      await api.send(ana, 'PUT', `/chats/${chat}/read`, { number: 11 });
      expect(await api.told('ten-ana')).toEqual([]);
    });

    it('takes it away from their other phone once it is read, and only then', async () => {
      const [ana, bea] = await pair('two');
      const other = await api.signIn('two-bea@x.test');
      await api.register(other, 'two-other', 'ios');
      const chat = await api.join(ana, bea);
      await api.db.query('delete from notice');
      await write(ana, chat);
      expect(await api.told('two-bea')).toEqual([MESSAGE]);
      expect(api.push.received).toHaveLength(2);
      api.push.received.length = 0;
      const read = { number: 1 };
      // Google takes its time: whoever reads does not wait for it.
      let answer = () => {};
      api.push.during(() => new Promise<void>((done) => (answer = done)));
      await api.send(bea, 'PUT', `/chats/${chat}/read`, read);
      await api.send(bea, 'PUT', `/chats/${chat}/read`, read);
      expect(api.push.received.map(({ token }) => token)).not.toContain('two-bea');
      api.push.during();
      answer();
      await vi.waitFor(() => expect(api.push.received).toHaveLength(2));
      const taken = api.push.received.map(({ token, data }) => [token, data.withdraw]).sort();
      expect(taken).toEqual([
        ['two-bea', `message:${chat}`],
        ['two-other', `message:${chat}`],
      ]);
    });

    it('says nothing of what no longer is, nor why (FR-006, FR-007)', async () => {
      const cases: [string, (a: Account, b: Account) => Promise<unknown>][] = [
        ['block', async (_, b) => api.send(b, 'POST', '/blocks', await ticketOf(b))],
        ['blocked', async (a) => api.send(a, 'POST', '/blocks', await ticketOf(a))],
        [
          'report',
          async (_, b) =>
            api.send(b, 'POST', '/reports', { ...(await ticketOf(b)), reason: 'other' }),
        ],
        ['deleted', (a) => api.db.query('delete from "user" where id = $1', [a.userId])],
        ['hidden', (_, b) => restrict(b, 'hidden')],
        ['suspended', (_, b) => restrict(b, 'suspended')],
        ['late', async () => pass(8 * 24 * HOUR)],
      ];
      for (const [name, happens] of cases) {
        const [ana, bea] = await pair(name);
        await api.meet(ana, bea);
        const chat = await api.join(ana, bea);
        await api.db.query('delete from notice');
        await write(ana, chat);
        await happens(ana, bea);
        expect([name, await api.told(`${name}-bea`)]).toEqual([name, []]);
      }
    });

    it('asks again whether they may still see each other, whatever the path (FR-007)', async () => {
      const [ana, bea] = await pair('rule');
      await lookAt(ana, bea);
      await api.db.query(`update preference set seeks = '{woman}' where user_id = $1`, [
        bea.userId,
      ]);
      expect(await api.told('rule-bea')).toEqual([]);

      const [eva, sol] = await pair('rule2');
      const chat = await api.join(eva, sol);
      await write(eva, chat);
      // The database erases the chat of a block; this is what would happen if it did not.
      await api.db.query('alter table block disable trigger user');
      await api.db.query(
        `insert into block (blocker, blocked, blocked_hash) values ($1, $2, 'h')`,
        [sol.userId, eva.userId],
      );
      await api.db.query('alter table block enable trigger user');
      expect(await api.told('rule2-bea')).toEqual([]);
    });

    it('says nothing of a look that was let pass, nor of a contact undone', async () => {
      const [ana, bea] = await pair('pass');
      await lookAt(ana, bea);
      const [received] = await api.looks(bea, 'received');
      await api.send(bea, 'PUT', `/looks/received/${received?.id}/pass`);
      expect(await api.told('pass-ana')).toEqual([]);
      expect(api.push.received).toEqual([]);

      const [eva, sol] = await pair('undo');
      const chat = await api.join(eva, sol);
      await write(eva, chat);
      expect((await api.send(eva, 'DELETE', `/chats/${chat}`)).statusCode).toBe(204);
      expect(await api.told('undo-bea')).toEqual([]);
    });
  });

  describe('coincidences (story 2)', () => {
    it('tells both once they have been apart 15 minutes, and not who (FR-003)', async () => {
      const [ana, bea] = await pair('met');
      await api.meet(ana, bea);
      api.beside([ana, bea]);
      for (let minute = 0; minute < 40; minute += 1) {
        pass(MINUTE);
        await api.hold();
        expect(await api.told('met-ana')).toEqual([]);
      }
      api.beside();
      pass(14 * MINUTE);
      await api.hold();
      expect(await api.told('met-ana')).toEqual([]);
      pass(MINUTE);
      expect(await api.told('met-ana')).toEqual([MET]);
      expect(api.push.received.map(({ token }) => token).sort()).toEqual(['met-ana', 'met-bea']);
      expect(api.push.received[0]?.data).toEqual({ kind: 'coincidence' });
    });

    it('waits while it is not known who is together', async () => {
      const [ana, bea] = await pair('blind');
      await api.meet(ana, bea);
      api.positions(false);
      pass(20 * MINUTE);
      expect(await api.told('blind-ana')).toEqual([]);
      api.positions(true);
      pass(15 * MINUTE);
      expect(await api.told('blind-ana')).toEqual([MET]);
    });

    it('tells once of several, and of the next ones an hour later', async () => {
      const [ana, bea] = await pair('party');
      const eva = await api.person('party-eva@x.test');
      const sol = await api.person('party-sol@x.test');
      await api.meet(ana, bea);
      await api.meet(ana, eva);
      pass(16 * MINUTE);
      expect(await api.told('party-ana')).toEqual([MET]);
      expect(await api.told('party-ana')).toEqual([]);
      await api.meet(ana, sol);
      await api.db.query(
        'update coincidence set expires_at = $1 where person_a = $2 or person_b = $2',
        [new Date(Date.now() + 24 * HOUR), sol.userId],
      );
      await api.db.query(`update notice set expires_at = $1 where due_at is not null`, [
        new Date(Date.now() + 24 * HOUR),
      ]);
      const times: number[] = [];
      for (let minute = 1; minute <= 90; minute += 1) {
        pass(MINUTE);
        if ((await api.told('party-ana')).length > 0) times.push(minute);
      }
      expect(times).toHaveLength(1);
      expect(times[0]).toBeGreaterThanOrEqual(60);
      expect(times[0]).toBeLessThanOrEqual(75);
    });

    it('says nothing of one already seen in «Cerca», taken off it, or over', async () => {
      const [ana, bea] = await pair('seen');
      const id = await api.meet(ana, bea);
      await api.cards(ana);
      expect((await api.send(bea, 'PUT', `/nearby/${id}/dismissal`)).statusCode).toBe(204);
      pass(16 * MINUTE);
      await api.told('seen-ana');
      expect(api.push.received).toEqual([]);

      const [eva, sol] = await pair('over');
      await api.meet(eva, sol);
      pass(25 * HOUR);
      expect(await api.told('over-ana')).toEqual([]);
      expect(await api.pending()).toBe(0);
    });

    it('is a new one when they meet again after it had ended', async () => {
      const [ana, bea] = await pair('renew');
      await api.meet(ana, bea, 30);
      await api.cards(ana);
      await api.db.query('delete from notice');
      await api.meet(ana, bea);
      pass(16 * MINUTE);
      expect(await api.told('renew-ana')).toEqual([MET]);
    });
  });

  describe('what each person chooses (story 3)', () => {
    it('leaves out only what they turned off, never their own account', async () => {
      const [ana, bea] = await pair('off');
      await api.send(bea, 'PUT', '/me/notices', {
        looks: true,
        messages: false,
        coincidences: false,
      });
      const chat = await api.join(ana, bea);
      await write(ana, chat);
      await measure(bea);
      expect((await api.told('off-bea')).sort()).toEqual([ACCOUNT, MUTUAL].sort());
    });
  });

  describe('the account (story 4)', () => {
    it('tells of a measure, also to who is suspended, until they see it', async () => {
      const [ana] = await pair('acc');
      await restrict(ana, 'suspended');
      await measure(ana);
      expect(await api.told('acc-ana')).toEqual([ACCOUNT]);
      expect(api.push.received[0]?.data).toEqual({ kind: 'account' });
      await measure(ana);
      await api.send(ana, 'GET', '/me/standing');
      expect(await api.told('acc-ana')).toEqual([]);
    });

    it('tells of the answer to an appeal', async () => {
      const [ana] = await pair('appeal');
      const id = await measure(ana);
      await api.db.query('delete from notice');
      await api.db.query(`insert into appeal (measure, text) values ($1, 'x')`, [id]);
      expect(await api.told('appeal-ana')).toEqual([]);
      await api.db.query(
        `update appeal set accepted = false, answer = 'x', answered_at = now() where measure = $1`,
        [id],
      );
      expect(await api.told('appeal-ana')).toEqual([ACCOUNT]);
    });

    it('reminds once, two days before, only who has not proved their age', async () => {
      const [ana, bea] = await pair('age');
      for (const { userId } of [ana, bea]) {
        await api.db.query(
          `insert into age_check (person, state, expires_at) values ($1, 'asked', $2)`,
          [userId, new Date(Date.now() + 7 * 24 * HOUR)],
        );
      }
      pass(4.9 * 24 * HOUR);
      expect(await api.told('age-ana')).toEqual([]);
      await api.db.query(
        `update age_check set state = 'sent', document_key = 'd', selfie_key = 's', sent_at = now() where person = $1`,
        [bea.userId],
      );
      pass(0.2 * 24 * HOUR);
      expect(await api.told('age-ana')).toEqual([ACCOUNT]);
      expect(api.push.received).toHaveLength(1);
      pass(24 * HOUR);
      expect(await api.told('age-ana')).toEqual([]);
    });

    it('tells of a photo that a person decided, not of one the filter did', async () => {
      const [ana, bea] = await pair('photo');
      const candidate = (who: Account, state: string) =>
        api.db.query(
          `insert into photo_candidate (person, object_key, width, height, bytes, state, reason, review_at)
           values ($1, $2, 1, 1, 1, $3, $4, $5)`,
          [
            who.userId,
            `k-${who.userId}`,
            state,
            ...(state === 'review' ? ['no_face', new Date()] : [null, null]),
          ],
        );
      await candidate(ana, 'checking');
      await api.db.query('delete from photo_candidate where person = $1', [ana.userId]);
      expect(await api.told('photo-ana')).toEqual([]);
      await candidate(ana, 'review');
      await candidate(bea, 'review');
      await api.db.query('delete from photo_candidate where person = $1', [ana.userId]);
      await api.db.query(
        `update photo_candidate set state = 'rejected', review_at = null where person = $1`,
        [bea.userId],
      );
      expect(await api.told('photo-ana')).toEqual([ACCOUNT]);
      expect(api.push.received).toHaveLength(2);
      // The account can go with one waiting.
      await candidate(ana, 'review');
      await api.db.query('delete from "user" where id = $1', [ana.userId]);
    });
  });

  describe('when something fails', () => {
    it('is tried again, later each time, and does not hold who writes', async () => {
      const [ana, bea] = await pair('down');
      const chat = await api.join(ana, bea);
      await api.db.query('delete from notice');
      await write(ana, chat);
      api.push.mood('down-bea', 'down');
      expect(await api.told('down-bea')).toEqual([]);
      pass(1_000);
      api.push.mood('down-bea', null);
      expect(await api.told('down-bea')).toEqual([]);
      expect(await write(ana, chat)).toBe(200);
      expect(await api.told('down-bea')).toEqual([MESSAGE]);
    });

    it('forgets the phone that no longer exists, and does not insist on one that is refused', async () => {
      const [ana, bea] = await pair('gone');
      const chat = await api.join(ana, bea);
      api.push.mood('gone-bea', 'gone');
      api.push.mood('gone-ana', 'refused');
      await write(ana, chat);
      await api.run();
      expect(await api.pending()).toBe(0);
      const { rows } = await api.db.query(`select token from phone where token like 'gone-%'`);
      expect(rows).toEqual([{ token: 'gone-ana' }]);
    });

    it('is sent once by two copies of the API at the same time', async () => {
      const [ana, bea] = await pair('copies');
      await lookAt(ana, bea);
      api.push.received.length = 0;
      await Promise.all([api.run(), api.run(), api.run()]);
      expect(api.push.received).toHaveLength(1);
    });

    it('does not lose what comes while another is being sent', async () => {
      const [ana, bea] = await pair('race');
      const chat = await api.join(ana, bea);
      await api.db.query('delete from notice');
      await write(ana, chat);
      api.push.during(() => write(ana, chat));
      expect(await api.told('race-bea')).toEqual([MESSAGE]);
      api.push.during();
      expect(await api.told('race-bea')).toEqual([MESSAGE]);
      expect(await api.told('race-bea')).toEqual([]);
    });
  });

  it('never carries who, what nor where, nor writes down the phone (SC-003, FR-012)', async () => {
    const written: string[] = [];
    const listen = (stream: NodeJS.WriteStream) =>
      vi.spyOn(stream, 'write').mockImplementation((chunk) => {
        written.push(String(chunk));
        return true;
      });
    const spies = [listen(process.stdout), listen(process.stderr)];
    try {
      const ana = await api.person('zenobia@x.test', 'Zenobia');
      const bea = await api.person('hortensia@x.test', 'Hortensia');
      await api.register(ana, 'secret-phone-ana');
      await api.register(bea, 'secret-phone-bea', 'ios');
      api.push.received.length = 0;
      await lookAt(ana, bea);
      await api.run();
      const chat = await api.join(ana, bea);
      await write(ana, chat, 'nos vemos en Sol');
      await measure(bea, 'por insultar');
      await api.db.query('delete from notice_setting');
      const eva = await api.person('leocadia@x.test', 'Leocadia');
      await api.meet(bea, eva);
      pass(16 * MINUTE);
      await api.run();
      api.push.mood('secret-phone-ana', 'down');
      api.push.mood('secret-phone-bea', 'down');
      await write(ana, chat, 'nos vemos en Sol');
      await api.run();
      const kinds = new Set(api.push.received.map(({ data }) => data.kind));
      expect([...kinds].sort()).toEqual(['account', 'coincidence', 'look', 'message', 'mutual']);
      const left = JSON.stringify(api.push.received);
      const people = [ana, bea, eva].map(({ userId }) => userId);
      for (const secret of [
        'Zenobia',
        'Hortensia',
        'Leocadia',
        '@x.test',
        'Sol',
        'insultar',
        'non_binary',
        ...people,
      ]) {
        expect(left).not.toContain(secret);
      }
      expect(written.join('')).toContain('could not be sent');
      for (const secret of ['secret-phone', 'Sol', ...people]) {
        expect(written.join('')).not.toContain(secret);
      }
    } finally {
      for (const spy of spies) spy.mockRestore();
    }
  });

  /** What the viewer's own phone would send to block or report the only one they see. */
  async function ticketOf(viewer: Account) {
    const [found] = await api.looks(viewer, 'mutual');
    return { ticket: found?.ticket };
  }
  const restrict = (who: Account, kind: string) =>
    api.db.query('insert into restriction (person, kind, why) values ($1, $2, $3)', [
      who.userId,
      kind,
      'other',
    ]);
  async function measure(who: Account, note = 'x'): Promise<string> {
    const { rows } = await api.db.query(
      `insert into measure (person, person_hash, kind, rule, note) values ($1, 'h', 'warning', 'other', $2) returning id`,
      [who.userId, note],
    );
    return rows[0].id;
  }
});
