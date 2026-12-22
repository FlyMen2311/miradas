import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startMeetingApp } from './meeting-app';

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
    await rows('update block set expires_at = now() where blocker = $1', ana.userId);
    const back = await api.person('late-b@x.test', 'Bea');
    await api.send(back, 'POST', '/visibility', again);
    await api.meet(ana, back);
    expect(await api.cards(ana)).toHaveLength(1);
  });
});
