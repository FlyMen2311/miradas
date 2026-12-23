import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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
