import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CleanupTimer } from '../src/modules/encounters/adapters/cleanup-timer';
import {
  COINCIDENCE_STORE,
  type CoincidenceStore,
} from '../src/modules/encounters/application/ports';
import { PHOTO_STORE, type PhotoStore } from '../src/modules/profile/application/photo-ports';
import { openValkey } from '../src/valkey/valkey.module';
import { fitsSchema } from './contract';
import { startMeetingApp } from './meeting-app';

describe('«Cerca»', () => {
  let api: Awaited<ReturnType<typeof startMeetingApp>>;

  beforeAll(async () => {
    api = await startMeetingApp();
  });
  afterAll(() => api?.stop());

  const pair = async (name: string) =>
    [
      await api.person(`${name}-a@x.test`, 'Ana'),
      await api.person(`${name}-b@x.test`, 'Bea'),
    ] as const;

  it('shows each to the other, with a name and an age and nothing else', async () => {
    const [ana, bea] = await pair('both');
    const id = await api.meet(ana, bea);
    const answer = await api.send(ana, 'GET', '/nearby');
    expect(answer.statusCode).toBe(200);
    expect(fitsSchema('Nearby', answer.json()).errors).toBe('No errors');
    expect(answer.json().next).toBeUndefined();
    const [card] = answer.json().people;
    expect(card).toEqual({
      id,
      name: 'Bea',
      age: expect.any(Number),
      ticket: expect.any(String),
      looked: false,
      marked: false,
    });
    expect(answer.body).not.toContain(bea.userId);
    expect(await api.cards(bea)).toEqual([expect.objectContaining({ id, name: 'Ana' })]);
  });

  it('ends for both after 24 hours', async () => {
    const [ana, bea] = await pair('ends');
    await api.meet(ana, bea, 23.9);
    expect(await api.cards(ana)).toHaveLength(1);
    await api.meet(ana, bea, 24);
    expect([await api.cards(ana), await api.cards(bea)]).toEqual([[], []]);
  });

  it('leaves out who no longer fits or whose account is gone', async () => {
    const [ana, bea] = await pair('change');
    await api.meet(ana, bea);
    const seeks = (who: string[]) =>
      api.send(bea, 'PUT', '/me/seeks', { seeks: who, consentVersion: '2026-12-22' });
    await seeks(['man']);
    expect([await api.cards(ana), await api.cards(bea)]).toEqual([[], []]);
    await seeks(['non_binary']);
    expect(await api.cards(ana)).toHaveLength(1);
    await api.send(bea, 'DELETE', '/me');
    expect(await api.cards(ana)).toEqual([]);
  });

  it('gives 20 at a time, each once, in an order that is not that of meeting', async () => {
    const ana = await api.person('crowd@x.test');
    const met: string[] = [];
    for (let n = 0; n < 45; n += 1) {
      const userId = `crowd-${n}`;
      await api.db.query(`insert into "user" (id, name, email) values ($1, '', $1)`, [userId]);
      await api.db.query(
        `insert into profile (user_id, name, birth_date, gender) values ($1, $1, '1990-05-03', 'non_binary')`,
        [userId],
      );
      // Every fifth one does not fit: the pages are full all the same.
      await api.db.query(
        `insert into preference (user_id, seeks, age_min, age_max) values ($1, $2, 18, 99)`,
        [userId, n % 5 === 0 ? ['man'] : ['non_binary']],
      );
      await api.db.query(
        `insert into photo (user_id, object_key, width, height, bytes) values ($1, $1, 1, 1, 1)`,
        [userId],
      );
      const id = await api.meet(ana, { userId }, n / 10);
      if (n % 5 !== 0) met.push(id);
    }
    const first = (await api.send(ana, 'GET', '/nearby')).json();
    const second = (await api.send(ana, 'GET', `/nearby?after=${first.next}`)).json();
    expect([first.people.length, second.people.length, second.next]).toEqual([20, 16, undefined]);
    const ids = [...first.people, ...second.people].map(({ id }: { id: string }) => id);
    expect(ids).toEqual([...met].sort());
    expect((await api.send(ana, 'GET', '/nearby?after=x')).json()).toEqual({
      code: 'INVALID_PAGE',
    });
  });

  it('gives the photo only while they are shown, and the same answer in every other case', async () => {
    const [ana, bea] = await pair('photo');
    const other = await api.person('photo-c@x.test');
    const jpeg = await sharp({
      create: { width: 8, height: 8, channels: 3, background: 'teal' },
    })
      .jpeg()
      .toBuffer();
    const store = api.app.get<PhotoStore>(PHOTO_STORE, { strict: false });
    await store.put(`test-${bea.userId}`, jpeg);
    const id = await api.meet(ana, bea);
    const photo = await api.send(ana, 'GET', `/nearby/${id}/photo`);
    expect(photo.statusCode).toBe(200);
    expect(photo.headers['content-type']).toBe('image/jpeg');
    expect(photo.headers['cache-control']).toBe('private, no-store');

    const refused = [
      await api.send(other, 'GET', `/nearby/${id}/photo`),
      await api.send(ana, 'GET', `/nearby/${randomUUID()}/photo`),
      await api.send(ana, 'GET', '/nearby/x/photo'),
      await api.send(other, 'PUT', `/nearby/${id}/dismissal`),
      await api.send(other, 'DELETE', `/nearby/${id}/dismissal`),
    ];
    await api.meet(ana, bea, 25);
    refused.push(await api.send(ana, 'GET', `/nearby/${id}/photo`));
    for (const answer of refused) {
      expect([answer.statusCode, answer.json()]).toEqual([404, { code: 'NOT_FOUND' }]);
    }
  });

  it('takes someone out only for who asks, for a day, and can put them back', async () => {
    const [ana, bea] = await pair('dismiss');
    const id = await api.meet(ana, bea);
    expect((await api.send(ana, 'PUT', `/nearby/${id}/dismissal`)).statusCode).toBe(204);
    expect(await api.cards(ana)).toEqual([]);
    expect(await api.cards(bea)).toHaveLength(1);
    expect((await api.send(ana, 'DELETE', `/nearby/${id}/dismissal`)).statusCode).toBe(204);
    expect(await api.cards(ana)).toHaveLength(1);

    await api.send(ana, 'PUT', `/nearby/${id}/dismissal`);
    // Together again the same day.
    await api.meet(ana, bea);
    expect(await api.cards(ana)).toEqual([]);
    // A day later: what they completed before is still hidden, and what they complete now is not.
    await api.db.query(`update dismissal set until = now() - interval '1 hour' where viewer = $1`, [
      ana.userId,
    ]);
    await api.meet(ana, bea, 2);
    expect(await api.cards(ana)).toEqual([]);
    await api.meet(ana, bea);
    expect(await api.cards(ana)).toHaveLength(1);
  });

  it('lets someone disappear from everyone at once', async () => {
    const [ana, bea] = await pair('disappear');
    const third = await api.person('disappear-c@x.test');
    await api.meet(ana, bea);
    await api.meet(ana, third);
    await api.meet(bea, third);
    await api.send(ana, 'POST', '/visibility', { minutes: 30 });
    expect((await api.send(ana, 'DELETE', '/nearby')).statusCode).toBe(204);
    expect((await api.send(ana, 'GET', '/visibility')).json()).toEqual({ visible: false });
    expect(await api.cards(ana)).toEqual([]);
    expect(await api.cards(bea)).toHaveLength(1);
    expect(await api.cards(third)).toHaveLength(1);
    const valkey = openValkey(api.valkeyUrl);
    expect(await valkey.keys('*')).toEqual([]);
    valkey.disconnect();
  });

  it('does not bring back who disappears just as the while is being completed', async () => {
    const [ana, bea] = await pair('race');
    const store = api.app.get<CoincidenceStore>(COINCIDENCE_STORE, { strict: false });
    const tomorrow = new Date(Date.now() + 24 * 60 * 60_000);
    let forgotten: Promise<void> | undefined;
    // Asked and answered before the other hides, and written after.
    await store.renew(bea.userId, [ana.userId], tomorrow, async (ids) => {
      forgotten = store.forget(ana.userId);
      await new Promise((resolve) => setTimeout(resolve, 200));
      return new Set(ids);
    });
    await forgotten;
    expect(await api.cards(bea)).toEqual([]);
    // And if the other had hidden already.
    await store.renew(bea.userId, [ana.userId], tomorrow, async () => new Set([bea.userId]));
    expect(await api.cards(bea)).toEqual([]);
  });

  it('erases what has ended, and only that', async () => {
    const [ana, bea] = await pair('cleanup');
    const third = await api.person('cleanup-c@x.test');
    await api.db.query('delete from coincidence');
    await api.db.query('delete from dismissal');
    await api.meet(ana, bea, 25);
    const kept = await api.meet(ana, third, 23);
    await api.db.query(
      `insert into dismissal values ($1, $2, now() - interval '25 hours'), ($1, $3, now() - interval '23 hours')`,
      [ana.userId, bea.userId, third.userId],
    );
    await api.db.query(
      `insert into block (blocker, blocked_hash, expires_at) values ($1, 'old', now() - interval '1 second'), ($1, 'new', now() + interval '1 day')`,
      [ana.userId],
    );
    await api.db.query(
      `insert into report (reported_hash, reason, expires_at) values ('old', 'other', now() - interval '1 second'), ('new', 'other', null)`,
    );
    await api.app.get(CleanupTimer, { strict: false }).run();
    const rows = async (query: string) => (await api.db.query(query)).rows;
    expect(await rows('select id from coincidence')).toEqual([{ id: kept }]);
    expect(await rows('select person from dismissal')).toEqual([{ person: third.userId }]);
    expect(await rows('select blocked_hash from block')).toEqual([{ blocked_hash: 'new' }]);
    expect(await rows('select reported_hash from report')).toEqual([{ reported_hash: 'new' }]);
  });
});
