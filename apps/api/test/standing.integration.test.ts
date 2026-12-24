import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import document from '../openapi.json';
import { Cleanup } from '../src/modules/account/application/cleanup';
import { type Account, startMeetingApp } from './meeting-app';

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';

/** What reaches or moves towards other people: refused to someone out of sight. A new route has to be added or not. */
const NOT_HIDDEN = [
  'acceptLook',
  'becomeVisible',
  'look',
  'markPerson',
  'putPosition',
  'sendMessage',
];
/** The only ones left to someone suspended (FR-009). */
const EVEN_SUSPENDED = [
  'appealMeasure',
  'deleteMe',
  'forgetPhone',
  'getNoticeSettings',
  'getStanding',
  'putNoticeSettings',
  'registerPhone',
  'seeMeasure',
];

const operations = Object.entries(document.paths)
  .flatMap(([path, methods]) =>
    Object.entries(methods).map(([method, { operationId }]) => ({
      method: method.toUpperCase() as Method,
      path: path.replace('/v1', '').replaceAll(/\{\w+\}/g, () => randomUUID()),
      id: operationId as string,
    })),
  )
  .filter(({ id }) => id !== 'getHealth')
  // Last: afterwards there is no account to ask with.
  .sort((a, b) => Number(a.id === 'deleteMe') - Number(b.id === 'deleteMe'));

describe('an account with a restriction (spec 007, FR-006, FR-009, FR-011)', () => {
  let api: Awaited<ReturnType<typeof startMeetingApp>>;

  beforeAll(async () => {
    api = await startMeetingApp();
  });

  afterAll(async () => {
    await api?.stop();
  });

  const restrict = (who: Account, kind: 'hidden' | 'suspended', until: string | null = null) =>
    api.db.query(
      `insert into restriction (person, kind, until, why) values ($1, $2, now() + $3::interval, 'harassment')
       on conflict (person) do update set kind = excluded.kind, until = excluded.until`,
      [who.userId, kind, until],
    );

  /** The operations that answer that the account may not, with that code. */
  async function refused(who: Account, code: string): Promise<string[]> {
    const ids: string[] = [];
    for (const { method, path, id } of operations) {
      const { statusCode, body } = await api.send(
        who,
        method,
        path,
        method === 'GET' ? undefined : {},
      );
      if (statusCode === 403 && JSON.parse(body).code === code) ids.push(id);
    }
    return ids.sort();
  }

  it('can do nothing while suspended but leave', async () => {
    const eva = await api.person('eva@example.com');
    await restrict(eva, 'suspended');
    const all = operations.map(({ id }) => id).filter((id) => !EVEN_SUSPENDED.includes(id));
    expect(await refused(eva, 'SUSPENDED')).toEqual(all.sort());
  });

  it('publishes nothing without the rules of today (spec 007, FR-019)', async () => {
    const up = await api.person('rules@example.com');
    expect(await refused(up, 'RULES_REQUIRED')).toEqual([]);
    for (const version of [null, 0]) {
      const ana = await api.person(`rules-${version}@example.com`);
      await api.db.query('update profile set rules_version = $2 where user_id = $1', [
        ana.userId,
        version,
      ]);
      expect(await refused(ana, 'RULES_REQUIRED')).toEqual([
        'acceptLook',
        'becomeVisible',
        'look',
        'markPerson',
        'putPhoto',
        'putProfile',
        'sendMessage',
      ]);
    }
  });

  it('cannot approach anyone while out of sight, and keeps the rest', async () => {
    const ana = await api.person('ana@example.com');
    await restrict(ana, 'hidden');
    expect(await refused(ana, 'UNDER_REVIEW')).toEqual(NOT_HIDDEN);
  });

  it('is as before when its week ends', async () => {
    const leo = await api.person('leo@example.com');
    await restrict(leo, 'suspended', '1 hour');
    expect((await api.send(leo, 'GET', '/me')).statusCode).toBe(403);
    await restrict(leo, 'suspended', '-1 second');
    expect((await api.send(leo, 'GET', '/me')).statusCode).toBe(200);
  });

  it.each(['hidden', 'suspended'] as const)(
    'is not shown in «Cerca» while %s, and is again after',
    async (kind) => {
      const [julia, marcos] = [
        await api.person(`julia-${kind}@example.com`, 'Julia'),
        await api.person(`marcos-${kind}@example.com`, 'Marcos'),
      ];
      await api.meet(julia, marcos);
      const seen = async () => (await api.cards(julia)).map(({ name }) => name);
      expect(await seen()).toEqual(['Marcos']);

      await restrict(marcos, kind);
      expect(await seen()).toEqual([]);

      await api.db.query('delete from restriction where person = $1', [marcos.userId]);
      // A suspension also ends what they had met; being out of sight erases nothing.
      if (kind === 'suspended') await api.meet(julia, marcos);
      expect(await seen()).toEqual(['Marcos']);
    },
  );

  it('forgets where the person is and closes the chat they have open in less than 10 seconds', async () => {
    const [ana, bea] = [await api.person('cut-a@x.test'), await api.person('cut-b@x.test')];
    const url = await api.listen();
    const closed = [];
    for (const who of [ana, bea]) {
      expect((await api.send(who, 'POST', '/visibility', { minutes: 30 })).statusCode).toBe(201);
      const socket = new WebSocket(`${url.replace('http', 'ws')}/v1/live`, {
        headers: { cookie: who.cookie },
      });
      await once(socket, 'open');
      closed.push(once(socket, 'close').then(([code]) => code));
    }
    const since = Date.now();
    await restrict(ana, 'suspended');
    await restrict(bea, 'hidden');
    expect(await closed[0]).toBe(4401);
    await expect
      .poll(async () => (await api.send(bea, 'GET', '/visibility')).json().visible, {
        timeout: 9_000,
      })
      .toBeFalsy();
    expect(Date.now() - since).toBeLessThan(10_000);
    // Being out of sight does not take the chats away.
    expect(await Promise.race([closed[1], 'open'])).toBe('open');
  }, 15_000);

  it('leaves no way back with the same address to whoever is suspended for good, and does to the rest', async () => {
    const [eva, leo] = [await api.person('for-good@x.test'), await api.person('for-a-week@x.test')];
    await api.db.query('delete from blocked_identity');
    await restrict(eva, 'suspended');
    await restrict(leo, 'suspended', '7 days');
    // Their account is still theirs, to appeal or to leave.
    expect((await api.signIn('for-good@x.test')).userId).toBe(eva.userId);
    for (const who of [eva, leo])
      expect((await api.send(who, 'DELETE', '/me')).statusCode).toBe(204);

    await expect(api.signIn('for-good@x.test')).rejects.toThrow('SUSPENDED');
    await expect(api.signIn('for-a-week@x.test')).resolves.toBeDefined();
    const { rows } = await api.db.query(
      `select why, hash from blocked_identity where expires_at between now() + interval '364 days' and now() + interval '367 days'`,
    );
    expect(rows).toEqual([{ why: 'suspended', hash: expect.any(String) }]);
  });

  it('leaves no way back either when the account goes for not being used', async () => {
    const zoe = await api.person('dormant@x.test');
    await restrict(zoe, 'suspended');
    await api.db.query(
      `update "user" set last_seen_at = now() - interval '3 years', inactivity_warned_at = now() - interval '60 days' where id = $1`,
      [zoe.userId],
    );
    await api.app.get(Cleanup, { strict: false }).run(new Date());
    expect((await api.db.query('select id from "user" where id = $1', [zoe.userId])).rows).toEqual(
      [],
    );
    await expect(api.signIn('dormant@x.test')).rejects.toThrow('SUSPENDED');
  });
});
