import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type Valkey from 'iovalkey';
import { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { migrateDatabase } from '../src/db/database';
import {
  COINCIDENCE_STORE,
  type CoincidenceStore,
  PEOPLE,
  type People,
  VISIBILITY_STORE,
  type VisibilityStore,
} from '../src/modules/encounters/application/ports';
import { ReceivePosition } from '../src/modules/encounters/application/receive-position';
import { openValkey } from '../src/valkey/valkey.module';
import { completeAccount } from './complete-account';
import { testConfig } from './config';
import { startPostgres, startValkey } from './services';

const MINUTE = 60_000;
const LATITUDE = 40.4169;
/** Metres to the north of the café. */
const north = (metres: number) => LATITUDE + metres / 111_195;
const TURN: Record<string, string> = {
  julia: '6f0c8c4e-6d0e-4b9e-9d0e-3f0d6b1f7a11',
  Marcos: '6f0c8c4e-6d0e-4b9e-9d0e-3f0d6b1f7a12',
  other: '6f0c8c4e-6d0e-4b9e-9d0e-3f0d6b1f7a13',
};

describe('spending a while in the same place', () => {
  let postgres: Awaited<ReturnType<typeof startPostgres>>;
  let server: Awaited<ReturnType<typeof startValkey>>;
  let app: NestFastifyApplication;
  let db: Pool;
  let valkey: Valkey;
  let store: VisibilityStore;
  let receive: ReceivePosition;
  let now: number;

  beforeAll(async () => {
    [postgres, server] = await Promise.all([startPostgres(), startValkey()]);
    await migrateDatabase(postgres.url);
    app = await createApp(testConfig({ DATABASE_URL: postgres.url, VALKEY_URL: server.url }));
    await app.init();
    db = new Pool({ connectionString: postgres.url });
    valkey = openValkey(server.url);
    const any = { strict: false };
    store = app.get<VisibilityStore>(VISIBILITY_STORE, any);
    receive = new ReceivePosition(
      store,
      app.get<People>(PEOPLE, any),
      app.get<CoincidenceStore>(COINCIDENCE_STORE, any),
      () => new Date(now),
    );
  });

  afterAll(async () => {
    valkey?.disconnect();
    await db?.end();
    await app?.close();
    await server?.stop();
    await postgres?.stop();
  });

  beforeEach(async () => {
    now = Date.now();
    await valkey.flushall();
    await db.query('delete from "user"');
    for (const id of ['julia', 'Marcos', 'other']) {
      await db.query('insert into "user" (id, name, email) values ($1, $2, $3)', [id, '', id]);
      await completeAccount(db, id);
      await show(id);
    }
    await db.query(`update profile set gender = 'man' where user_id = 'Marcos'`);
    await db.query(`update preference set seeks = '{woman}' where user_id = 'Marcos'`);
  });

  const show = (id: string) =>
    store.start(id, { id: TURN[id] ?? '', until: new Date(Date.now() + 120 * MINUTE) });

  const send = (id: string, latitude = LATITUDE, more: object = {}) =>
    receive.execute(id, {
      visibilityId: TURN[id],
      latitude,
      longitude: -3.7035,
      accuracy: 20,
      simulated: false,
      ...more,
    });

  /** Both send every 30 seconds for that long. */
  async function together(minutes: number, a = 'julia', b = 'Marcos', metres = 20) {
    for (let step = 0; step <= minutes * 2; step += 1) {
      now += 30_000;
      expect(await send(a)).toBe('received');
      expect(await send(b, north(metres))).toBe('received');
    }
  }

  const met = async () =>
    (await db.query('select id, person_a, person_b, expires_at from coincidence')).rows;

  it('is a coincidence after five minutes, one for both, without the place', async () => {
    await together(4.5);
    expect(await met()).toEqual([]);
    now += 30_000;
    await send('julia');
    const [row, ...more] = await met();
    expect(more).toEqual([]);
    expect([row.person_a, row.person_b]).toEqual(['Marcos', 'julia']);
    expect(row.expires_at.getTime()).toBe(now + 24 * 60 * MINUTE);
  });

  it('is the same one when they meet again, with its time renewed', async () => {
    await together(5);
    const [first] = await met();
    now += 30 * MINUTE;
    await together(5);
    const rows = await met();
    expect(rows).toHaveLength(1);
    expect(rows[0].id).toBe(first.id);
    expect(rows[0].expires_at.getTime()).toBeGreaterThan(first.expires_at.getTime() + 30 * MINUTE);
  });

  it('is one also when both positions arrive at once', async () => {
    await together(4.5);
    now += 30_000;
    await Promise.all([send('julia'), send('Marcos')]);
    expect(await met()).toHaveLength(1);
  });

  it('is nothing when they only cross, or are not that near', async () => {
    await together(2);
    now += 4 * MINUTE;
    await together(3);
    expect(await met()).toEqual([]);
    await together(6, 'julia', 'Marcos', 80);
    expect(await met()).toEqual([]);
  });

  it('is nothing when one hides, or their time ends, before completing it', async () => {
    await together(4);
    await store.hide('Marcos');
    now += MINUTE;
    await send('julia');
    expect(await met()).toEqual([]);

    await show('Marcos');
    await together(4);
    await valkey.del('visible:Marcos');
    now += MINUTE;
    await send('julia');
    expect(await send('Marcos')).toBe('NOT_VISIBLE');
    expect(await met()).toEqual([]);
  });

  it('is nothing when the other stopped sending', async () => {
    await together(3);
    for (let step = 0; step < 6; step += 1) {
      now += 30_000;
      await send('julia');
    }
    expect(await met()).toEqual([]);
  });

  it('is nothing between two who do not fit, whoever it is that does not', async () => {
    await together(6, 'julia', 'other');
    expect(await met()).toEqual([]);
    await db.query(`update preference set age_min = 20, age_max = 30 where user_id = 'Marcos'`);
    await together(6);
    expect(await met()).toEqual([]);
  });

  it.each([
    ['julia', 'Marcos'],
    ['Marcos', 'julia'],
  ])('is nothing when %s has blocked %s', async (blocker, blocked) => {
    await db.query('insert into block (blocker, blocked, blocked_hash) values ($1, $2, $3)', [
      blocker,
      blocked,
      'hash',
    ]);
    await together(6);
    expect(await met()).toEqual([]);
  });

  it('does not believe a made-up position, nor for a while whoever sent it', async () => {
    await together(4);
    now += 30_000;
    expect(await send('Marcos', LATITUDE, { simulated: true })).toBe('received');
    await store.hide('Marcos');
    await show('Marcos');
    await together(6);
    expect(await met()).toEqual([]);
    expect(await valkey.zrange('geo', 0, -1)).toEqual(['julia']);
    const left = await valkey.pttl('distrust:Marcos');
    expect(left).toBeGreaterThan(9 * MINUTE);
    expect(left).toBeLessThanOrEqual(10 * MINUTE);
  });

  it('forgives one impossible jump and not two in a row', async () => {
    await together(4);
    now += 30_000;
    await send('julia');
    await send('Marcos', 48.85);
    now += 30_000;
    await send('Marcos');
    await send('julia');
    expect(await met()).toHaveLength(1);

    await db.query('delete from coincidence');
    for (const _ of [1, 2]) {
      now += 30_000;
      await send('Marcos', 48.85);
    }
    await together(6);
    expect(await met()).toEqual([]);
  });

  it('does not count a position that is not precise', async () => {
    for (let step = 0; step <= 12; step += 1) {
      now += 30_000;
      await send('julia');
      await send('Marcos', LATITUDE, { accuracy: 200 });
    }
    expect(await met()).toEqual([]);
  });

  it('knows who are together now, in either order, until they part or one hides', async () => {
    const ask = () =>
      store.togetherNow([
        ['julia', 'Marcos'],
        ['Marcos', 'julia'],
        ['julia', 'other'],
      ]);
    expect(await store.togetherNow([])).toEqual([]);
    expect(await ask()).toEqual([false, false, false]);
    await together(1);
    expect(await ask()).toEqual([true, true, false]);
    // The key ends by itself, three minutes after the last time.
    const [key = ''] = await valkey.keys('together:*');
    const left = await valkey.pttl(key);
    expect(left > 0 && left <= 3 * MINUTE).toBe(true);
    await store.hide('Marcos');
    expect(await ask()).toEqual([false, false, false]);
  });
});
