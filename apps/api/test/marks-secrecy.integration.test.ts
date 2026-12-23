import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type Account, startMeetingApp } from './meeting-app';

const PATHS = [
  '/nearby',
  '/marks',
  '/looks',
  '/looks/received',
  '/looks/sent',
  '/looks/mutual',
  '/chats',
  '/ended-chats',
  '/visibility',
  '/me',
];

/** Principle II: nobody can tell that they have been marked, nor that someone has it off (FR-003, SC-002). */
describe('what can be told of a mark', () => {
  let api: Awaited<ReturnType<typeof startMeetingApp>>;
  beforeAll(async () => {
    api = await startMeetingApp();
  });
  afterAll(() => api?.stop());

  const without = (body: string) =>
    body
      .replace(/"ticket":"[^"]+"/g, '"ticket"')
      .replace(/"id":"[^"]+"/g, '"id"')
      .replace(/"(nextAt|expiresAt)":"[^"]+"/g, '"$1"');

  async function everything(who: Account) {
    const answers = [];
    for (const path of PATHS) {
      const { statusCode, body, headers } = await api.send(who, 'GET', path);
      expect([path, statusCode]).toEqual([path, 200]);
      const { date, 'x-request-id': _, 'content-length': __, ...rest } = headers;
      answers.push({ path, headers: rest, body: without(body) });
    }
    return answers;
  }
  const met = async (name: string) => {
    const ana = await api.person(`${name}-a@x.test`, 'Ana');
    const bea = await api.person(`${name}-b@x.test`, 'Bea');
    return { ana, bea, id: await api.meet(ana, bea) };
  };
  const act = async (who: Account, method: 'PUT' | 'DELETE', id: string) => {
    const { statusCode, body } = await api.send(who, method, `/nearby/${id}/mark`);
    return [method, statusCode, body];
  };

  it('nothing, by whoever is marked, before, during and after', async () => {
    for (const on of [true, false]) {
      const { ana, bea, id } = await met(`marked-${on}`);
      await api.secondChance(ana);
      await api.secondChance(bea, on);
      const before = await everything(bea);
      await act(ana, 'PUT', id);
      expect(await everything(bea)).toEqual(before);
      await act(ana, 'DELETE', id);
      expect(await everything(bea)).toEqual(before);
    }
  });

  it('nothing, by marking: neither that it is mutual nor that the other has it off', async () => {
    const seen: unknown[] = [];
    for (const other of ['off', 'on', 'marked', 'marked before']) {
      const { ana, bea, id } = await met(other.replace(' ', '-'));
      await api.secondChance(ana);
      await api.secondChance(bea, other !== 'off');
      if (other.startsWith('marked')) await act(bea, 'PUT', id);
      if (other === 'marked before') await act(bea, 'DELETE', id);
      seen.push([
        await act(ana, 'PUT', id),
        await act(ana, 'PUT', id),
        await everything(ana),
        await act(ana, 'DELETE', id),
        await act(ana, 'DELETE', id),
        await everything(ana),
      ]);
    }
    for (const one of seen) expect(one).toEqual(seen[0]);
  });

  it('not where, when nor how far, once they are told', async () => {
    const { ana, bea } = await met('told');
    await api.join(ana, bea);
    await api.db.query('update mutual set again = true');
    const [pair] = await api.looks(ana, 'mutual');
    expect(Object.keys(pair ?? {}).sort()).toEqual(
      ['again', 'age', 'id', 'name', 'new', 'ticket'].sort(),
    );
  });
});
