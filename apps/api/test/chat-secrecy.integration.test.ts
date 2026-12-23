import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { WebSocket } from 'ws';
import { LiveGateway } from '../src/modules/chat/adapters/live.gateway';
import { type Account, startMeetingApp } from './meeting-app';

/** Principle II: nobody is told that the other one has left, how, or whether they have read (SC-005). */
describe('what who stays can tell', () => {
  let api: Awaited<ReturnType<typeof startMeetingApp>>;
  let url: string;
  const printed: string[] = [];
  beforeAll(async () => {
    for (const out of [process.stdout, process.stderr]) {
      const write = out.write.bind(out);
      vi.spyOn(out, 'write').mockImplementation(((chunk: string | Uint8Array, ...rest: never[]) => {
        printed.push(String(chunk));
        return write(chunk, ...rest);
      }) as typeof out.write);
    }
    api = await startMeetingApp();
    url = await api.listen();
  });
  afterAll(async () => {
    await api?.stop();
    vi.restoreAllMocks();
  });

  const ticket = async (who: Account, chat: string) =>
    (await api.send(who, 'GET', `/chats/${chat}`)).json().ticket;
  const ENDS: Record<string, (leaver: Account, chat: string) => Promise<{ statusCode: number }>> = {
    undo: (leaver, chat) => api.send(leaver, 'DELETE', `/chats/${chat}`),
    block: async (leaver, chat) =>
      api.send(leaver, 'POST', '/blocks', { ticket: await ticket(leaver, chat) }),
    report: async (leaver, chat) =>
      api.send(leaver, 'POST', '/reports', {
        ticket: await ticket(leaver, chat),
        reason: 'harassment',
      }),
    'delete the account': (leaver) => api.send(leaver, 'DELETE', '/me'),
  };

  async function whatTheySee(name: string, end: (typeof ENDS)[string], written: boolean) {
    const ana = await api.person(`secret-a${name}@x.test`, 'Ana');
    const bea = await api.person(`secret-b${name}@x.test`, 'Bea');
    const chat = await api.join(ana, bea);
    const id = randomUUID();
    const write = (text: string, messageId: string = randomUUID()) =>
      api.send(bea, 'PUT', `/chats/${chat}/messages/${messageId}`, { text });
    if (written) {
      await write('Palabra secreta', id);
      await api.send(ana, 'PUT', `/chats/${chat}/read`, { number: 1 });
    }
    const socket = new WebSocket(`${url.replace('http', 'ws')}/v1/live`, {
      headers: { cookie: bea.cookie },
    });
    const heard: string[] = [];
    socket.on('message', (data) => heard.push(String(data)));
    await once(socket, 'open');

    expect((await end(ana, chat)).statusCode).toBe(204);

    await api.app.get(LiveGateway).check();
    const seen = [];
    for (const [method, path, body] of [
      ['GET', ''],
      ['GET', '/messages'],
      ['GET', '/messages?after=0'],
      ['PUT', '/read', { number: 1 }],
      ['DELETE', ''],
    ] as const) {
      seen.push(await api.send(bea, method, `/chats/${chat}${path}`, body));
    }
    seen.push(await write('¿Hola?'), await write('Palabra secreta', id));
    for (const path of ['/chats', '/looks', '/looks/mutual', '/nearby', '/ended-chats']) {
      seen.push(await api.send(bea, 'GET', path));
    }
    seen.push(await api.send(bea, 'GET', `/looks/mutual/${chat}/photo`));
    socket.close();
    return {
      heard,
      answers: seen.map(({ statusCode, headers, body }) => {
        const { date: _, ...others } = headers;
        // What is random: identifiers and the length and text of the ticket stay out, but not that they are there.
        return [
          statusCode,
          { ...others, 'content-length': String(body.length) },
          body
            .replace(/"id":"[0-9a-f-]{36}"/g, '"id":"?"')
            .replace(/"ticket":"[^"]+"/g, '"ticket":"?"'),
        ];
      }),
    };
  }

  it.each([true, false])('is the same in the four endings (with messages: %s)', async (written) => {
    const all = [];
    for (const [index, end] of Object.values(ENDS).entries()) {
      all.push(await whatTheySee(`${written}-${index}`, end, written));
    }
    const [first, ...rest] = all;
    expect(first?.heard).toEqual([]);
    expect(JSON.stringify(first)).toContain(written ? 'Ana' : '"chats\\":[]');
    for (const one of rest) expect(one).toEqual(first);
  });

  it('prints no text, name or address (FR-012)', async () => {
    const all = printed.join('');
    for (const secret of ['Palabra secreta', '¿Hola?', 'secret-a', 'Ana', 'Bea', 'token=']) {
      expect(all).not.toContain(secret);
    }
  });
});
