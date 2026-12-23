import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type Account, startMeetingApp } from './meeting-app';

type Api = Awaited<ReturnType<typeof startMeetingApp>>;
type Answer = { statusCode: number };

/** What there can be between two people when one of them is suspended, with the answers that made it. */
const BETWEEN: Record<
  string,
  (api: Api, ana: Account, bea: Account, met: string) => Promise<Answer[]>
> = {
  'only having met': async () => [],
  'a look of who stays': async (api, _ana, bea, met) => [
    await api.send(bea, 'PUT', `/nearby/${met}/look`, { when: 'now' }),
  ],
  'a look of who goes': async (api, ana, _bea, met) => [
    await api.send(ana, 'PUT', `/nearby/${met}/look`, { when: 'now' }),
  ],
  'a mark': async (api, _ana, bea, met) => {
    await api.secondChance(bea);
    return [await api.send(bea, 'PUT', `/nearby/${met}/mark`)];
  },
  'a dismissal': async (api, _ana, bea, met) => [
    await api.send(bea, 'PUT', `/nearby/${met}/dismissal`),
  ],
  'a chat with nothing said': async (api, ana, bea) => {
    await api.join(ana, bea);
    return [];
  },
  'a chat': async (api, ana, bea) => [await wrote(api, ana, await api.join(ana, bea))],
  'a chat already ended': async (api, ana, bea) => {
    const chat = await api.join(ana, bea);
    return [await wrote(api, ana, chat), await api.send(ana, 'DELETE', `/chats/${chat}`)];
  },
};

const wrote = (api: Api, who: Account, chat: string) =>
  api.send(who, 'PUT', `/chats/${chat}/messages/${randomUUID()}`, { text: 'Palabra' });

describe('what the others can tell of a suspension (spec 007, FR-007, SC-004)', () => {
  let api: Api;
  beforeAll(async () => {
    api = await startMeetingApp();
  });
  afterAll(() => api?.stop());

  const suspend = ({ userId }: Account) =>
    api.db.query(
      `insert into restriction (person, kind, why) values ($1, 'suspended', 'harassment')`,
      [userId],
    );
  const remove = (who: Account) => api.send(who, 'DELETE', '/me');

  let turn = 0;
  async function whatTheySee(
    prepare: (typeof BETWEEN)[string],
    end: (who: Account) => Promise<unknown>,
  ) {
    const name = `gone-${++turn}`;
    const ana = await api.person(`${name}-a@x.test`, 'Ana');
    const bea = await api.person(`${name}-b@x.test`, 'Bea');
    const met = await api.meet(ana, bea);
    const [card] = await api.cards(bea);
    for (const { statusCode } of await prepare(api, ana, bea, met)) {
      expect(statusCode).toBeLessThan(300);
    }
    const { rows: pairs } = await api.db.query(
      'select id from mutual where $1 in (person_a, person_b)',
      [bea.userId],
    );
    const chat = pairs[0]?.id ?? randomUUID();

    await end(ana);

    const seen: [string, number, string][] = [];
    const ask = async (method: 'GET' | 'PUT' | 'POST' | 'DELETE', path: string, body?: object) => {
      const { statusCode, body: text } = await api.send(bea, method, path, body);
      seen.push([
        `${method} ${path.replace(met, 'met').replace(chat, 'chat')}`,
        statusCode,
        text
          .replaceAll(/"id":"[0-9a-f-]{36}"/g, '"id":"?"')
          .replaceAll(/"ticket":"[^"]+"/g, '"ticket":"?"')
          .replaceAll(/"\w+":"\d{4}-\d\d-\d\dT[^"]+"/g, '"date":"?"'),
      ]);
    };
    const lists = [
      '/nearby',
      '/looks',
      '/looks/received',
      '/looks/sent',
      '/looks/mutual',
      '/marks',
      '/chats',
      '/ended-chats',
    ];
    for (const path of lists) await ask('GET', path);
    await ask('GET', `/nearby/${met}/photo`);
    await ask('GET', `/chats/${chat}`);
    await ask('GET', `/chats/${chat}/messages`);
    await ask('PUT', `/chats/${chat}/messages/${met}`, { text: '¿Hola?' });
    await ask('DELETE', `/chats/${chat}`);
    await ask('PUT', `/nearby/${met}/look`, { when: 'now' });
    await ask('PUT', `/nearby/${met}/mark`);
    await ask('DELETE', `/nearby/${met}/mark`);
    await ask('PUT', `/nearby/${met}/dismissal`);
    await ask('DELETE', `/nearby/${met}/dismissal`);
    await ask('POST', '/reports', { ticket: card?.ticket, reason: 'harassment' });
    await ask('POST', '/blocks', { ticket: card?.ticket });
    for (const path of lists) await ask('GET', path);
    return seen;
  }

  it.each(Object.entries(BETWEEN))(
    'is what a deleted account leaves, with %s',
    async (_, prepare) => {
      expect(await whatTheySee(prepare, suspend)).toEqual(await whatTheySee(prepare, remove));
    },
  );
});
