import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ChatCleanupTimer } from '../src/modules/chat/adapters/cleanup-timer';
import { type Account, startMeetingApp } from './meeting-app';

describe('keeping away from someone', () => {
  let api: Awaited<ReturnType<typeof startMeetingApp>>;

  beforeAll(async () => {
    api = await startMeetingApp();
  });
  afterAll(() => api?.stop());

  /** Two who have met, and the ticket Ana has for Bea. */
  async function met(name: string) {
    const ana = await api.person(`${name}-a@x.test`, 'Ana');
    const bea = await api.person(`${name}-b@x.test`, 'Bea');
    await api.meet(ana, bea);
    const [card] = await api.cards(ana);
    return { ana, bea, ticket: card?.ticket ?? '' };
  }
  const rows = async (query: string, ...values: unknown[]) =>
    (await api.db.query(query, values)).rows;
  const again = { minutes: 30 };

  it('blocks in both directions, for good, and tells the other nothing', async () => {
    const { ana, bea, ticket } = await met('block');
    const before = (await api.send(bea, 'GET', '/me')).json();
    expect((await api.send(ana, 'POST', '/blocks', { ticket })).statusCode).toBe(204);
    expect((await api.send(ana, 'POST', '/blocks', { ticket })).statusCode).toBe(204);
    const [row, ...more] = await rows('select * from block where blocker = $1', ana.userId);
    expect(more).toEqual([]);
    expect([row.blocked, row.expires_at]).toEqual([bea.userId, null]);

    await api.meet(ana, bea);
    expect([await api.cards(ana), await api.cards(bea)]).toEqual([[], []]);
    // The same as if they had never met.
    expect((await api.send(bea, 'GET', '/nearby')).json()).toEqual({ people: [] });
    expect((await api.send(bea, 'GET', '/me')).json()).toEqual(before);
  });

  it('keeps a report with its reason and blocks, and a second one too', async () => {
    const { ana, bea, ticket } = await met('report');
    const report = (body: object) => api.send(ana, 'POST', '/reports', { ticket, ...body });
    expect((await report({ reason: 'photo', text: ' No es suya ' })).statusCode).toBe(204);
    expect((await report({ reason: 'harassment' })).statusCode).toBe(204);
    expect(
      await rows(
        'select reporter, reported, reason, text, expires_at from report where reporter = $1 order by created_at',
        ana.userId,
      ),
    ).toEqual([
      {
        reporter: ana.userId,
        reported: bea.userId,
        reason: 'photo',
        text: 'No es suya',
        expires_at: null,
      },
      {
        reporter: ana.userId,
        reported: bea.userId,
        reason: 'harassment',
        text: null,
        expires_at: null,
      },
    ]);
    expect(await rows('select id from block where blocker = $1', ana.userId)).toHaveLength(1);
    expect([await api.cards(ana), await api.cards(bea)]).toEqual([[], []]);
  });

  it('needs a ticket of one’s own, and a known reason', async () => {
    const { ana, bea, ticket } = await met('ticket');
    const answers = [
      await api.send(bea, 'POST', '/blocks', { ticket }),
      await api.send(ana, 'POST', '/blocks', { ticket: `${ticket}x` }),
      await api.send(bea, 'POST', '/reports', { ticket, reason: 'photo' }),
    ];
    for (const answer of answers) {
      expect([answer.statusCode, answer.json()]).toEqual([404, { code: 'NOT_FOUND' }]);
    }
    const wrong = await api.send(ana, 'POST', '/reports', { ticket, reason: 'boring' });
    expect([wrong.statusCode, wrong.json()]).toEqual([400, { code: 'INVALID_REPORT' }]);
    expect((await api.send(ana, 'POST', '/blocks', {})).json()).toEqual({ code: 'INVALID_BLOCK' });
    expect(
      await rows('select id from block where blocker = any($1)', [ana.userId, bea.userId]),
    ).toEqual([]);
  });

  it('works on who has just disappeared', async () => {
    const { ana, bea, ticket } = await met('gone');
    expect((await api.send(bea, 'DELETE', '/nearby')).statusCode).toBe(204);
    expect(
      (await api.send(ana, 'POST', '/reports', { ticket, reason: 'harassment' })).statusCode,
    ).toBe(204);
    expect(await rows('select reported from report where reporter = $1', ana.userId)).toEqual([
      { reported: bea.userId },
    ]);
  });

  it('outlives the account for a year, also if it was deleted first, and finds who comes back', async () => {
    const { ana, bea, ticket } = await met('back');
    await api.send(bea, 'DELETE', '/me');
    await api.send(ana, 'POST', '/reports', { ticket, reason: 'harassment' });
    await api.send(ana, 'POST', '/blocks', { ticket });
    const [kept, ...more] = await rows(
      `select blocked, expires_at > now() + interval '364 days' as year from block where blocker = $1`,
      ana.userId,
    );
    expect([kept, more]).toEqual([{ blocked: null, year: true }, []]);

    const back = await api.person('back-b@x.test', 'Bea');
    expect(back.userId).not.toBe(bea.userId);
    expect((await api.send(back, 'POST', '/visibility', again)).statusCode).toBe(201);
    await api.meet(ana, back);
    expect([await api.cards(ana), await api.cards(back)]).toEqual([[], []]);
    expect(
      await rows('select blocked, expires_at from block where blocker = $1', ana.userId),
    ).toEqual([{ blocked: back.userId, expires_at: null }]);
    expect(
      await rows('select reported, expires_at from report where reporter = $1', ana.userId),
    ).toEqual([{ reported: back.userId, expires_at: null }]);
  });

  it('works with an old card on who has already come back and is visible', async () => {
    const { ana, bea, ticket } = await met('quick');
    await api.send(bea, 'DELETE', '/me');
    const back = await api.person('quick-b@x.test', 'Bea');
    await api.send(back, 'POST', '/visibility', again);
    await api.meet(ana, back);
    expect(await api.cards(ana)).toHaveLength(1);
    expect((await api.send(ana, 'POST', '/blocks', { ticket })).statusCode).toBe(204);
    expect([await api.cards(ana), await api.cards(back)]).toEqual([[], []]);
  });

  it('does not find who comes back after the year', async () => {
    const { ana, bea, ticket } = await met('late');
    await api.send(ana, 'POST', '/blocks', { ticket });
    await api.send(bea, 'DELETE', '/me');
    await rows(
      `update block set expires_at = now() - interval '1 second' where blocker = $1`,
      ana.userId,
    );
    const back = await api.person('late-b@x.test', 'Bea');
    await api.send(back, 'POST', '/visibility', again);
    await api.meet(ana, back);
    expect(await api.cards(ana)).toHaveLength(1);
  });

  describe('with messages', () => {
    const say = (who: Account, chat: string, text: string) =>
      api.send(who, 'PUT', `/chats/${chat}/messages/${randomUUID()}`, { text });
    const report = async (who: Account, ticket: string) =>
      expect(
        (await api.send(who, 'POST', '/reports', { ticket, reason: 'harassment' })).statusCode,
      ).toBe(204);
    const reported = async ({ userId }: Account) =>
      (await rows('select messages from report where reporter = $1', userId))[0].messages;

    async function chatting(name: string) {
      const ana = await api.person(`chat-${name}-a@x.test`, 'Ana');
      const bea = await api.person(`chat-${name}-b@x.test`, 'Bea');
      const chat = await api.join(ana, bea);
      const [card] = (await api.send(ana, 'GET', '/chats')).json().chats;
      return { ana, bea, chat, ticket: card.ticket as string };
    }

    it('keeps the last 50 of an open chat, and who wrote each', async () => {
      const { ana, bea, chat, ticket } = await chatting('open');
      await say(bea, chat, 'm1');
      await api.db.query(
        `insert into message (id, mutual, number, sender, body, sent_at)
         select gen_random_uuid(), $1, n, case when n % 2 = 0 then $2 else $3 end, 'm' || n, now()
         from generate_series(2, 60) n`,
        [chat, ana.userId, bea.userId],
      );
      await report(ana, ticket);
      const kept = await reported(ana);
      expect(kept).toHaveLength(50);
      expect(kept[0]).toEqual({ reported: true, text: 'm11', sentAt: expect.any(String) });
      expect(kept[49]).toMatchObject({ reported: false, text: 'm60' });
      expect((await api.send(ana, 'GET', '/chats')).json()).toEqual({ chats: [] });
      expect((await api.send(ana, 'GET', '/ended-chats')).json()).toEqual({ chats: [] });
    });

    it.each(['undo', 'delete'])(
      'keeps those of a chat that the other one ended (%s)',
      async (how) => {
        const { ana, bea, chat } = await chatting(`ended-${how}`);
        await say(bea, chat, 'Algo grave');
        await say(ana, chat, 'Déjame');
        await api.send(bea, 'DELETE', how === 'undo' ? `/chats/${chat}` : '/me');
        const ended = async () => (await api.send(ana, 'GET', '/ended-chats')).json().chats;
        const [one] = await ended();
        await report(ana, one.ticket);
        expect(await reported(ana)).toMatchObject([
          { reported: true, text: 'Algo grave' },
          { reported: false, text: 'Déjame' },
        ]);
        expect(await ended()).toEqual([]);
        const [{ hash }] = await rows(
          'select reported_hash as hash from report where reporter = $1',
          ana.userId,
        );
        expect(hash).toMatch(/^[0-9a-f]{64}$/);
      },
    );

    it('keeps nothing when they never wrote, or after 7 days', async () => {
      const silent = await chatting('silent');
      await report(silent.ana, silent.ticket);
      expect(await reported(silent.ana)).toBeNull();

      const late = await chatting('late');
      await say(late.bea, late.chat, 'Hola');
      await api.send(late.bea, 'DELETE', `/chats/${late.chat}`);
      await api.db.query(
        `update ended_chat set ends_at = now() - interval '1 second' where keeper = $1`,
        [late.ana.userId],
      );
      await report(late.ana, late.ticket);
      expect(await reported(late.ana)).toBeNull();
    });

    it('erases on time the hidden copies, the messages of a report and the 30 days', async () => {
      const { ana, bea, chat } = await chatting('clean');
      await say(bea, chat, 'Hola');
      await api.send(bea, 'DELETE', `/chats/${chat}`);
      const eva = await chatting('clean-report');
      await say(eva.bea, eva.chat, 'Hola');
      await report(eva.ana, eva.ticket);
      const left = async () =>
        (
          await rows(
            `select (select count(*)::int from ended_chat where keeper = $1) as copies,
               (select count(*)::int from apart where $1 in (person_a, person_b)) as apart,
               (select messages is not null from report where reporter = $2) as messages`,
            ana.userId,
            eva.ana.userId,
          )
        )[0];
      const cleanup = () => api.app.get(ChatCleanupTimer).run();
      await cleanup();
      expect(await left()).toEqual({ copies: 1, apart: 1, messages: true });
      await api.db.query(`update ended_chat set ends_at = now() - interval '1 second'`);
      await api.db.query(`update apart set until = now() - interval '1 second'`);
      await api.db.query(`update report set created_at = now() - interval '366 days'`);
      await cleanup();
      expect(await left()).toEqual({ copies: 0, apart: 0, messages: false });
    });
  });
});
