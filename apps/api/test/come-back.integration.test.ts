import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Enforce } from '../src/modules/moderation/application/enforce';
import { startMeetingApp } from './meeting-app';

describe('deleting the account and coming back (spec 007)', () => {
  let api: Awaited<ReturnType<typeof startMeetingApp>>;
  beforeAll(async () => {
    api = await startMeetingApp();
  });
  afterAll(() => api?.stop());

  let turn = 0;
  /** Measured so many days ago, without the account since, and back now with the same address. */
  async function back(kind: string, daysAgo: number, annulled = false) {
    const email = `back${++turn}@x.test`;
    const first = await api.person(email, 'Eva');
    // As it is kept: under the fingerprint of the address.
    const other = await api.person(`by${turn}@x.test`, 'Ana');
    await api.meet(other, first);
    const [card] = await api.cards(other);
    await api.send(other, 'POST', '/reports', { ticket: card?.ticket, reason: 'other' });
    await api.db.query(
      `insert into measure (person, person_hash, kind, rule, note, created_at, annulled_at)
       select reported, reported_hash, $2, 'harassment', 'x', now() - $3 * interval '1 day', $4::timestamptz
       from report where reported = $1`,
      [first.userId, kind, daysAgo, annulled ? new Date() : null],
    );
    await api.db.query(
      `update report set state = 'acted', decided_at = now() where reported = $1`,
      [first.userId],
    );
    await api.db.query('delete from "user" where id = $1', [first.userId]);
    const again = await api.person(email, 'Eva');
    expect(again.userId).not.toBe(first.userId);
    const visible = await api.send(again, 'POST', '/visibility', { minutes: 30 });
    const standing = (await api.send(again, 'GET', '/me/standing')).json();
    return { visible: visible.statusCode, standing };
  }

  it('does not end a suspension of a week', async () => {
    const { visible, standing } = await back('week', 2);
    expect(visible).toBeGreaterThanOrEqual(400);
    expect(standing.state).toBe('suspended');
    const days = (new Date(standing.until).getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(4.9);
    expect(days).toBeLessThan(5.1);
  });

  it('does not save anyone from proving their age', async () => {
    const { visible, standing } = await back('age_check', 3);
    expect(visible).toBeGreaterThanOrEqual(400);
    expect(standing).toMatchObject({ state: 'hidden', ageCheck: { state: 'asked' } });
  });

  it.each([
    ['a suspension that was over', 'week', 8, false],
    ['one that was annulled', 'week', 2, true],
    ['an age that was proved', 'age_check', 3, true],
    ['a warning', 'warning', 2, false],
  ])('leaves %s behind, but known', async (_, kind, days, annulled) => {
    const { visible, standing } = await back(kind, days, annulled);
    expect(visible).toBeLessThan(300);
    expect(standing.state).toBe('good');
    const { rows } = await api.db.query(
      'select person is null as gone, expires_at from measure order by created_at desc',
    );
    expect(rows.filter(({ gone }) => gone)).toEqual([]);
  });
});

describe('when a suspension of a week is over (spec 007)', () => {
  let api: Awaited<ReturnType<typeof startMeetingApp>>;
  beforeAll(async () => {
    api = await startMeetingApp();
  });
  afterAll(() => api?.stop());

  const over = async (person: string) => {
    await api.db.query(
      `insert into restriction (person, kind, until, why)
       values ($1, 'suspended', now() - interval '1 second', 'harassment')`,
      [person],
    );
    await api.app.get(Enforce, { strict: false }).execute();
  };

  it('is out of sight still whoever has their age to prove, or was reported for it meanwhile', async () => {
    const asked = await api.person('asked@x.test', 'Eva');
    await api.db.query(
      `insert into age_check (person, state, expires_at) values ($1, 'asked', now() + interval '9 days')`,
      [asked.userId],
    );
    const young = await api.person('young@x.test', 'Noa');
    const ana = await api.person('ana@x.test', 'Ana');
    await api.meet(ana, young);
    const [card] = await api.cards(ana);
    await api.send(ana, 'POST', '/reports', { ticket: card?.ticket, reason: 'underage' });
    // As if it had come during the suspension, which it does not replace.
    await api.db.query('delete from restriction where person = $1', [young.userId]);
    for (const who of [asked, young]) {
      await over(who.userId);
      const standing = (await api.send(who, 'GET', '/me/standing')).json();
      expect(standing.state).toBe('hidden');
    }
  });

  it('is back to normal anyone else', async () => {
    const eva = await api.person('back@x.test', 'Eva');
    await over(eva.userId);
    expect((await api.send(eva, 'GET', '/me/standing')).json().state).toBe('good');
    const { rowCount } = await api.db.query('select 1 from restriction where person = $1', [
      eva.userId,
    ]);
    expect(rowCount).toBe(0);
  });
});
