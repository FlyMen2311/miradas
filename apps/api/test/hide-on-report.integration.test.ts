import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type Account, startMeetingApp } from './meeting-app';

describe('being out of sight until the reports are read (spec 007, FR-011)', () => {
  let api: Awaited<ReturnType<typeof startMeetingApp>>;
  beforeAll(async () => {
    api = await startMeetingApp();
  });
  afterAll(() => api?.stop());

  async function report(reporter: Account, person: Account, reason = 'photo') {
    await api.meet(reporter, person);
    // Who reports also blocks: without that, the same one could not find them again to report twice.
    await api.db.query('delete from block where blocker = $1', [reporter.userId]);
    const [card] = await api.cards(reporter);
    const { statusCode } = await api.send(reporter, 'POST', '/reports', {
      ticket: card?.ticket,
      reason,
    });
    expect(statusCode).toBe(204);
  }
  const people = (name: string, howMany: number) =>
    Array.from({ length: howMany }).reduce<Promise<Account[]>>(
      async (all, _, index) => [...(await all), await api.person(`${name}-${index}@x.test`)],
      Promise.resolve([]),
    ) as Promise<[Account, Account, Account, Account]>;
  const restriction = async ({ userId }: Account) =>
    (await api.db.query('select kind, why, until from restriction where person = $1', [userId]))
      .rows[0];

  it('takes one report for looking under 18', async () => {
    const [eva, ana] = await people('age', 2);
    await report(ana, eva, 'underage');
    expect(await restriction(eva)).toEqual({ kind: 'hidden', why: 'underage', until: null });
  });

  it('does not hide again for that whoever proved their age', async () => {
    const [eva, ana] = await people('proved', 2);
    await api.db.query(`insert into age_check (person, state) values ($1, 'proved')`, [eva.userId]);
    await report(ana, eva, 'underage');
    expect(await restriction(eva)).toBeUndefined();
  });

  it('takes three different people for the rest, and one who insists is one', async () => {
    const [eva, ana, bea, cleo] = await people('three', 4);
    for (const reporter of [ana, ana, ana, bea]) await report(reporter, eva);
    expect(await restriction(eva)).toBeUndefined();
    await report(cleo, eva);
    expect(await restriction(eva)).toEqual({ kind: 'hidden', why: 'photo', until: null });
  });

  it('counts three who report at the same time', async () => {
    const [eva, ...reporters] = await people('same', 4);
    const tickets: [Account, string][] = [];
    for (const reporter of reporters) {
      await api.meet(reporter, eva);
      tickets.push([reporter, (await api.cards(reporter))[0]?.ticket ?? '']);
    }
    await Promise.all(
      tickets.map(([who, ticket]) =>
        api.send(who, 'POST', '/reports', { ticket, reason: 'other' }),
      ),
    );
    expect((await restriction(eva))?.kind).toBe('hidden');
  });

  it('does not count what was already dismissed', async () => {
    const [eva, ana, bea, cleo] = await people('dismissed', 4);
    await report(ana, eva);
    await api.db.query(
      `update report set state = 'dismissed', decided_at = now() where reported = $1`,
      [eva.userId],
    );
    await report(bea, eva);
    await report(cleo, eva);
    expect(await restriction(eva)).toBeUndefined();
  });

  it('never turns a suspension into less, and counts one that is over as none', async () => {
    const [eva, ana, bea] = await people('suspended', 3);
    await api.meet(ana, eva);
    const [card] = await api.cards(ana);
    await api.db.query(
      `insert into restriction (person, kind, why) values ($1, 'suspended', 'photo')`,
      [eva.userId],
    );
    await api.send(ana, 'POST', '/reports', { ticket: card?.ticket, reason: 'underage' });
    expect((await restriction(eva))?.kind).toBe('suspended');

    await api.db.query(
      `update restriction set until = now() - interval '1 second' where person = $1`,
      [eva.userId],
    );
    await report(bea, eva, 'underage');
    expect(await restriction(eva)).toEqual({ kind: 'hidden', why: 'underage', until: null });
  });

  it('erases nothing: everything is there when it ends', async () => {
    const [eva, ana, bea] = await people('back', 3);
    const chat = await api.join(eva, bea);
    await report(ana, eva, 'underage');
    expect((await api.send(eva, 'GET', `/chats/${chat}`)).statusCode).toBe(200);
    expect((await api.send(bea, 'GET', `/chats/${chat}`)).statusCode).toBe(200);
    await api.db.query('delete from restriction where person = $1', [eva.userId]);
    expect((await api.send(eva, 'GET', '/looks/mutual')).json().people).toHaveLength(1);
  });

  it('is not escaped by deleting the account and coming back with the same address', async () => {
    const [eva, ana] = await people('return', 2);
    await report(ana, eva, 'underage');
    await api.send(eva, 'DELETE', '/me');
    const again = await api.person('return-0@x.test');
    const start = await api.send(again, 'POST', '/visibility', { minutes: 30 });
    expect([start.statusCode, start.json().code]).toEqual([403, 'UNDER_REVIEW']);
    expect((await restriction(again))?.kind).toBe('hidden');
  });
});
