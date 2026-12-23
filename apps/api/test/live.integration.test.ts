import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { LiveGateway } from '../src/modules/chat/adapters/live.gateway';
import { type Account, startMeetingApp } from './meeting-app';

describe('news while the app is open', () => {
  let api: Awaited<ReturnType<typeof startMeetingApp>>;
  let url: string;
  beforeAll(async () => {
    api = await startMeetingApp();
    url = (await api.listen()).replace(/^http/, 'ws');
  });
  afterAll(() => api?.stop());

  const connect = (cookie?: string, path = '/v1/live') =>
    new WebSocket(`${url}${path}`, cookie ? { headers: { cookie } } : {});
  const closed = (socket: WebSocket) =>
    new Promise<number>((done) => void socket.on('error', () => {}).on('close', done));
  const phones = ({ userId }: Account) =>
    (api.app.get(LiveGateway) as unknown as { phones: Map<string, Set<unknown>> }).phones.get(
      userId,
    )?.size ?? 0;

  async function open(who: Account) {
    const socket = connect(who.cookie);
    const heard: string[] = [];
    socket.on('message', (data) => heard.push(String(data)));
    const before = phones(who);
    await once(socket, 'open');
    await expect.poll(() => phones(who)).toBeGreaterThan(Math.min(before, 4));
    return { socket, heard };
  }
  const write = (who: Account, chat: string, text = 'Hola') =>
    api.send(who, 'PUT', `/chats/${chat}/messages/${randomUUID()}`, { text });

  async function pair(name: string) {
    const ana = await api.person(`${name}-a@x.test`, 'Ana');
    const bea = await api.person(`${name}-b@x.test`, 'Bea');
    return { ana, bea, chat: await api.join(ana, bea) };
  }

  it('lets nobody in without a session', async () => {
    expect(await closed(connect())).toBe(4401);
    expect(await closed(connect('better-auth.session_token=invented'))).toBe(4401);
    const elsewhere = connect(undefined, '/v1/other');
    expect(await closed(elsewhere)).toBe(1006);
  });

  it('says that there is something in a chat to its two people, and never what', async () => {
    const { ana, bea, chat } = await pair('notice');
    const eva = await api.person('notice-c@x.test', 'Eva');
    const [hers, theirs, others] = [await open(ana), await open(bea), await open(eva)];
    await write(ana, chat, 'Un secreto');
    const notice = [JSON.stringify({ type: 'changed', chat })];
    await expect.poll(() => [hers.heard, theirs.heard]).toEqual([notice, notice]);
    // Reading and ending are never announced to the other one.
    await api.send(bea, 'PUT', `/chats/${chat}/read`, { number: 1 });
    await api.send(bea, 'DELETE', `/chats/${chat}`);
    hers.socket.send('{"type":"changed"}');
    await new Promise((done) => setTimeout(done, 200));
    expect([hers.heard, theirs.heard, others.heard]).toEqual([notice, notice, []]);
    for (const { socket } of [hers, theirs, others]) socket.close();
  });

  it('cuts whoever closes their session, and phones that no longer answer', async () => {
    const { ana, bea } = await pair('cut');
    const [hers, theirs] = [await open(ana), await open(bea)];
    const gateway = api.app.get(LiveGateway);
    await gateway.check();
    expect([hers.socket.readyState, theirs.socket.readyState]).toEqual([1, 1]);

    await api.db.query('delete from session where user_id = $1', [ana.userId]);
    const end = closed(hers.socket);
    await gateway.check();
    expect(await end).toBe(4401);
    expect(theirs.socket.readyState).toBe(1);

    const gone = closed(theirs.socket);
    theirs.socket.pause();
    await gateway.check();
    await gateway.check();
    theirs.socket.resume();
    expect(await gone).toBe(1006);
    await expect.poll(() => [phones(ana), phones(bea)]).toEqual([0, 0]);
  });

  it('cuts whoever is suspended and does not let them back in', async () => {
    const { ana, bea } = await pair('suspended');
    const [hers, theirs] = [await open(ana), await open(bea)];
    await api.db.query(
      `insert into restriction (person, kind, why) values ($1, 'suspended', 'harassment')`,
      [ana.userId],
    );
    const end = closed(hers.socket);
    await api.app.get(LiveGateway).check();
    expect(await end).toBe(4401);
    expect(await closed(connect(ana.cookie))).toBe(4401);
    expect(theirs.socket.readyState).toBe(1);
  });

  it('does not take a failure of its own for a session that has ended', async () => {
    const ana = await api.person('failure@x.test', 'Ana');
    const { socket } = await open(ana);
    await api.db.query('alter table session rename to session_away');
    try {
      await api.app.get(LiveGateway).check();
      // The app comes back after this code, and not after 4401.
      expect(await closed(connect(ana.cookie))).toBe(1013);
      expect(socket.readyState).toBe(1);
    } finally {
      await api.db.query('alter table session_away rename to session');
    }
    socket.close();
  });

  it('keeps 5 phones for each person: the oldest gives way', async () => {
    const ana = await api.person('many@x.test', 'Ana');
    const first = await open(ana);
    const end = closed(first.socket);
    const rest = [];
    for (let n = 0; n < 5; n++) rest.push(await open(ana));
    expect(await end).toBe(4429);
    expect(phones(ana)).toBe(5);
    for (const { socket } of rest) socket.close();
  });

  it('survives a phone that sends too much', async () => {
    const ana = await api.person('big@x.test', 'Ana');
    const { socket } = await open(ana);
    const end = closed(socket);
    socket.send('x'.repeat(5000));
    expect([1006, 1009]).toContain(await end);
    expect((await api.send(ana, 'GET', '/chats')).statusCode).toBe(200);
  });

  it('has a message read by the other phone in less than 2 seconds, 95 of 100 times', async () => {
    const { ana, bea, chat } = await pair('fast');
    // Once answered, there is no limit of 10.
    await write(bea, chat);
    const { socket } = await open(bea);
    const took: number[] = [];
    let after = 0;
    let arrived: () => void = () => {};
    socket.on('message', async () => {
      const page = await api.send(bea, 'GET', `/chats/${chat}/messages?after=${after}`);
      after = page.json().messages.at(-1)?.number ?? after;
      arrived();
    });
    for (let n = 1; n <= 100; n++) {
      // Not the limit but the delivery is measured here.
      await api.db.query(`update message set sent_at = sent_at - interval '1 hour'`);
      const start = performance.now();
      const read = new Promise<void>((done) => {
        arrived = done;
      });
      expect((await write(ana, chat, `m${n}`)).statusCode).toBe(200);
      await read;
      took.push(performance.now() - start);
    }
    expect(took.sort((a, b) => a - b)[94]).toBeLessThan(2000);
    socket.close();
  });
});
