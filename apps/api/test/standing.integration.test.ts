import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import document from '../openapi.json';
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
const EVEN_SUSPENDED = ['deleteMe'];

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
    await api?.app.close();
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
      expect(await seen()).toEqual(['Marcos']);
    },
  );
});
