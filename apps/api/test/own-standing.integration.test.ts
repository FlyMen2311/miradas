import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fitsSchema } from './contract';
import { type Account, startMeetingApp } from './meeting-app';

describe('what each person is told about their account (spec 007, FR-008, FR-020)', () => {
  let api: Awaited<ReturnType<typeof startMeetingApp>>;
  beforeAll(async () => {
    api = await startMeetingApp();
  });
  afterAll(() => api?.stop());

  const standing = async (who: Account) => {
    const { statusCode, body } = await api.send(who, 'GET', '/me/standing');
    expect(statusCode).toBe(200);
    expect(fitsSchema('Standing', JSON.parse(body))).toEqual({ ok: true, errors: 'No errors' });
    return JSON.parse(body);
  };
  const decide = async ({ userId }: Account, daysAgo = 0) =>
    (
      await api.db.query(
        `insert into measure (person, person_hash, kind, rule, note, created_at)
         values ($1, 'h', 'week', 'harassment', 'Insultos', now() - $2 * interval '1 day') returning id`,
        [userId, daysAgo],
      )
    ).rows[0].id;

  it('is little when nothing has happened', async () => {
    expect(await standing(await api.person('good@x.test'))).toEqual({
      state: 'good',
      measures: [],
      reportAnswers: { acted: 0, dismissed: 0 },
      rulesVersion: 1,
      rulesAccepted: false,
      moderates: false,
    });
  });

  it('is the rule, the measure and until when, also while suspended, and never who or where', async () => {
    const eva = await api.person('eva@x.test', 'Eva');
    const ana = await api.person('ana@x.test', 'Ana');
    await api.db.query(
      `insert into report (reporter, reported, reported_hash, reason, text) values ($1, $2, 'h', 'harassment', 'Me sigue')`,
      [ana.userId, eva.userId],
    );
    const id = await decide(eva);
    await api.db.query(
      `insert into restriction (person, kind, until, why) values ($1, 'suspended', now() + interval '7 days', 'harassment')`,
      [eva.userId],
    );
    const told = await standing(eva);
    expect(told).toMatchObject({ state: 'suspended', rule: 'harassment' });
    expect(told.until).toBeDefined();
    expect(told.measures).toEqual([
      expect.objectContaining({
        id,
        kind: 'week',
        seen: false,
        appeal: 'possible',
        note: 'Insultos',
      }),
    ]);
    for (const secret of [ana.userId, 'Ana', 'Me sigue', 'report"']) {
      expect(JSON.stringify(told)).not.toContain(secret);
    }

    expect((await api.send(eva, 'PUT', `/me/measures/${id}/seen`)).statusCode).toBe(204);
    expect((await standing(eva)).measures[0].seen).toBe(true);
  });

  it('keeps showing an old measure until it is read, and then no more', async () => {
    const leo = await api.person('leo@x.test');
    const id = await decide(leo, 200);
    expect((await standing(leo)).measures[0]).toMatchObject({ seen: false, appeal: 'too_late' });
    await api.send(leo, 'PUT', `/me/measures/${id}/seen`);
    expect((await standing(leo)).measures).toEqual([]);
  });

  it('does not let anyone touch the measure of another', async () => {
    const [mia, tom] = [await api.person('mia@x.test'), await api.person('tom@x.test')];
    const id = await decide(mia);
    expect((await api.send(tom, 'PUT', `/me/measures/${id}/seen`)).statusCode).toBe(404);
    expect((await api.send(tom, 'PUT', '/me/measures/nothing/seen')).statusCode).toBe(404);
    expect((await standing(mia)).measures[0].seen).toBe(false);
  });
});
