import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fitsSchema } from './contract';
import { type Account, startMeetingApp } from './meeting-app';

const DAY = 24 * 60 * 60_000;

describe('chats', () => {
  let api: Awaited<ReturnType<typeof startMeetingApp>>;
  beforeAll(async () => {
    api = await startMeetingApp();
  });
  afterAll(() => api?.stop());
  beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'] }));
  afterEach(() => void vi.useRealTimers());
  const wait = (ms: number) => vi.setSystemTime(Date.now() + ms);

  const write = (who: Account, chat: string, text: string, id: string = randomUUID()) =>
    api.send(who, 'PUT', `/chats/${chat}/messages/${id}`, { text });
  const messages = async (who: Account, chat: string, query = '') =>
    (await api.send(who, 'GET', `/chats/${chat}/messages${query}`)).json();
  const texts = (page: { messages: { text: string }[] }) => page.messages.map(({ text }) => text);
  const list = async (who: Account) => (await api.send(who, 'GET', '/chats')).json().chats;
  const unread = async (who: Account) => (await api.send(who, 'GET', '/looks')).json().unreadChats;

  async function pair(name: string) {
    const ana = await api.person(`${name}-a@x.test`, 'Ana');
    const bea = await api.person(`${name}-b@x.test`, 'Bea');
    return { ana, bea, chat: await api.join(ana, bea) };
  }

  it('takes messages between two who have looked at each other, in one order for both', async () => {
    const { ana, bea, chat } = await pair('write');
    const first = await write(ana, chat, '  Hola 👋\n¿Qué tal?  ');
    expect(first.statusCode).toBe(200);
    expect(fitsSchema('Message', first.json())).toEqual({ ok: true, errors: 'No errors' });
    expect(first.json()).toMatchObject({ number: 1, mine: true, text: 'Hola 👋\n¿Qué tal?' });
    await write(bea, chat, 'Bien');
    const [hers, theirs] = [await messages(ana, chat), await messages(bea, chat)];
    expect(fitsSchema('Messages', hers)).toEqual({ ok: true, errors: 'No errors' });
    expect(texts(hers)).toEqual(['Hola 👋\n¿Qué tal?', 'Bien']);
    expect(hers.messages.map((one: object) => ({ ...one, mine: null }))).toEqual(
      theirs.messages.map((one: object) => ({ ...one, mine: null })),
    );
    expect(theirs.messages.map(({ mine }: { mine: boolean }) => mine)).toEqual([false, true]);
  });

  it('arrives covered if it is grave, only to who receives it, and nothing is kept (spec 007)', async () => {
    const { ana, bea, chat } = await pair('covered');
    const sent = await write(ana, chat, 'te voy a matar');
    expect(sent.json()).not.toHaveProperty('covered');
    await write(ana, chat, 'Hola');
    const [hers, theirs] = [await messages(ana, chat), await messages(bea, chat)];
    expect(fitsSchema('Messages', theirs)).toEqual({ ok: true, errors: 'No errors' });
    const covered = (page: { messages: { covered?: boolean }[] }) =>
      page.messages.map((one) => one.covered);
    expect(covered(theirs)).toEqual([true, undefined]);
    expect(covered(hers)).toEqual([undefined, undefined]);
    // Its text still arrives: who receives it decides whether to see it.
    expect(texts(theirs)).toEqual(['te voy a matar', 'Hola']);
    const { rows } = await api.db.query('select * from message where mutual = $1', [chat]);
    expect(JSON.stringify(rows)).not.toContain('covered');
    await write(ana, chat, 'eres una puta');
    const [card] = await list(bea);
    expect(card.last).toMatchObject({ text: 'eres una puta', covered: true });
  });

  it('is for nobody else, and cannot be told from one that does not exist', async () => {
    const { ana, chat } = await pair('third');
    const eva = await api.person('third-c@x.test', 'Eva');
    await write(ana, chat, 'Solo para ti');
    const routes = [
      ['GET', ''],
      ['GET', '/messages'],
      ['PUT', `/messages/${randomUUID()}`, { text: 'Hola' }],
      ['PUT', `/messages/${randomUUID()}`, { text: '' }],
      ['PUT', '/read', { number: 1 }],
      ['DELETE', ''],
    ] as const;
    for (const [method, path, body] of routes) {
      const [real, none] = await Promise.all(
        [chat, randomUUID()].map((id) => api.send(eva, method, `/chats/${id}${path}`, body)),
      );
      expect([method, path, real?.statusCode, real?.body]).toEqual([
        method,
        path,
        none?.statusCode,
        none?.body,
      ]);
      expect(real?.statusCode).toBe(method === 'DELETE' ? 204 : 404);
    }
    expect((await api.send(eva, 'GET', '/chats')).json()).toEqual({ chats: [] });
    // Neither someone they have only met.
    const id = await api.meet(ana, eva);
    expect((await write(eva, id, 'Hola')).statusCode).toBe(404);
    expect(texts(await messages(ana, chat))).toEqual(['Solo para ti']);
  });

  it('refuses what is not a message', async () => {
    const { ana, chat } = await pair('invalid');
    for (const text of ['', '   ', 'a'.repeat(1001), 'a\u0000']) {
      const answer = await write(ana, chat, text);
      expect([answer.statusCode, answer.json().code]).toEqual([400, 'INVALID_MESSAGE']);
    }
    expect((await write(ana, chat, 'Hola', 'no-uuid')).statusCode).toBe(404);
    expect((await messages(ana, chat)).messages).toEqual([]);
  });

  it('keeps a message once however many times it is sent, and never changes it', async () => {
    const { ana, bea, chat } = await pair('again');
    const id = randomUUID();
    const answers = await Promise.all([1, 2, 3].map(() => write(ana, chat, 'Hola', id)));
    expect(new Set(answers.map(({ body }) => body)).size).toBe(1);
    expect((await write(ana, chat, 'Adiós', id)).statusCode).toBe(404);
    expect((await write(bea, chat, 'Hola', id)).statusCode).toBe(404);
    expect(texts(await messages(bea, chat))).toEqual(['Hola']);
  });

  it('waits for an answer after 10 messages, from two phones at once too', async () => {
    const { ana, bea, chat } = await pair('unanswered');
    const sent = await Promise.all(Array.from({ length: 12 }, (_, n) => write(ana, chat, `m${n}`)));
    expect(sent.filter(({ statusCode }) => statusCode === 200)).toHaveLength(10);
    const refused = sent.filter(({ statusCode }) => statusCode !== 200);
    expect(refused.map((one) => [one.statusCode, one.json().code])).toEqual([
      [409, 'WAIT_FOR_ANSWER'],
      [409, 'WAIT_FOR_ANSWER'],
    ]);
    await write(bea, chat, 'Perdona, aquí estoy');
    expect((await write(ana, chat, '¡Hola!')).statusCode).toBe(200);
  });

  it('takes 30 messages a minute between all the chats, and says when to go on', async () => {
    const { ana, bea, chat } = await pair('fast');
    const eva = await api.person('fast-c@x.test', 'Eva');
    const other = await api.join(ana, eva);
    await write(bea, chat, 'Hola');
    await Promise.all(Array.from({ length: 29 }, (_, n) => write(ana, chat, `m${n}`)));
    expect((await write(ana, other, 'Hola')).statusCode).toBe(200);
    wait(20_000);
    const refused = await write(ana, other, '¿Estás?');
    expect([refused.statusCode, refused.json().code, refused.headers['retry-after']]).toEqual([
      429,
      'TOO_MANY_MESSAGES',
      '40',
    ]);
    wait(40_000);
    expect((await write(ana, other, '¿Estás?')).statusCode).toBe(200);
  });

  it('is read by pages of 50, backwards and forwards', async () => {
    const { ana, chat } = await pair('pages');
    await api.db.query(
      `insert into message (id, mutual, number, sender, body, sent_at)
       select gen_random_uuid(), $1, n, $2, 'm' || n, now() from generate_series(1, 120) n`,
      [chat, ana.userId],
    );
    const numbers = async (query = '') => {
      const page = await messages(ana, chat, query);
      const all = page.messages.map(({ number }: { number: number }) => number);
      return [all[0], all.at(-1), all.length, page.more];
    };
    expect(await numbers()).toEqual([71, 120, 50, true]);
    expect(await numbers('?before=71')).toEqual([21, 70, 50, true]);
    expect(await numbers('?before=21')).toEqual([1, 20, 20, false]);
    expect(await numbers('?after=0')).toEqual([1, 50, 50, true]);
    expect(await numbers('?after=70')).toEqual([71, 120, 50, false]);
    expect((await messages(ana, chat, '?after=120')).messages).toEqual([]);
    for (const query of [
      '?before=0',
      '?before=x',
      '?after=-1',
      '?before=2&after=1',
      '?after=1.5',
    ]) {
      const answer = await api.send(ana, 'GET', `/chats/${chat}/messages${query}`);
      expect([query, answer.statusCode]).toEqual([query, 400]);
    }
  });

  it('lists the latest first, those never written at the end, by pages', async () => {
    const ana = await api.person('list-a@x.test', 'Ana');
    const chats: string[] = [];
    for (let n = 0; n < 23; n++) {
      chats.push(await api.join(ana, await api.person(`list-${n}@x.test`, `P${n}`)));
    }
    const written = chats.slice(0, 21);
    for (const chat of written) {
      wait(3000);
      await write(ana, chat, 'Hola');
    }
    const first = (await api.send(ana, 'GET', '/chats')).json();
    expect(fitsSchema('Chats', first)).toEqual({ ok: true, errors: 'No errors' });
    const next = `/chats?after=${encodeURIComponent(first.next)}`;
    // One moves to the top between the two pages: none is lost or repeated.
    await write(ana, written[20] ?? '', 'Otra vez');
    const second = (await api.send(ana, 'GET', next)).json();
    const ids = [...first.chats, ...second.chats].map(({ id }: { id: string }) => id);
    expect(ids).toEqual([...written.toReversed(), ...chats.slice(21).sort()]);
    expect(second.next).toBeUndefined();
    for (const after of ['x', `${chats[0]}`, '~', `ayer~${chats[0]}`]) {
      const answer = await api.send(ana, 'GET', `/chats?after=${encodeURIComponent(after)}`);
      expect([after, answer.statusCode]).toEqual([after, 400]);
    }
  });

  it('counts what is unread until it is read, on every phone, and only tells its reader', async () => {
    const { ana, bea, chat } = await pair('read');
    expect(await list(bea)).toMatchObject([{ id: chat, name: 'Ana', unread: 0, opened: false }]);
    await write(ana, chat, 'Uno');
    await write(ana, chat, 'Dos');
    expect(await list(bea)).toMatchObject([{ unread: 2, last: { text: 'Dos', mine: false } }]);
    expect([await unread(bea), await unread(ana)]).toEqual([1, 0]);

    const seenByAna = async () => [
      (await list(ana)).map((one: object) => ({ ...one, ticket: null })),
      await messages(ana, chat),
      (await api.send(ana, 'GET', '/looks')).body,
    ];
    const before = await seenByAna();
    const read = (number: unknown) => api.send(bea, 'PUT', `/chats/${chat}/read`, { number });
    expect((await read(1)).statusCode).toBe(204);
    expect(await list(bea)).toMatchObject([{ unread: 1, opened: true }]);
    expect((await read(2_000_000_000_000)).statusCode).toBe(204);
    expect((await read(1)).statusCode).toBe(204);
    expect(await list(bea)).toMatchObject([{ unread: 0 }]);
    expect(await unread(bea)).toBe(0);
    expect(await seenByAna()).toEqual(before);
    for (const number of [-1, 1.5, '1', null]) expect((await read(number)).statusCode).toBe(400);
    // Not beyond the last: the next one is unread.
    await write(ana, chat, 'Tres');
    expect(await unread(bea)).toBe(1);
  });

  it('goes on although they no longer look for each other', async () => {
    const { ana, bea, chat } = await pair('changed');
    await api.db.query(`update preference set seeks = '{man}' where user_id = $1`, [ana.userId]);
    expect((await write(bea, chat, 'Hola')).statusCode).toBe(200);
    expect(texts(await messages(ana, chat))).toEqual(['Hola']);
  });

  it('ends for both when one undoes the contact, who do not see each other for 30 days', async () => {
    const { ana, bea, chat } = await pair('undo');
    await write(ana, chat, 'Hola');
    const undo = () => api.send(ana, 'DELETE', `/chats/${chat}`);
    expect([(await undo()).statusCode, (await undo()).statusCode]).toEqual([204, 204]);
    for (const who of [ana, bea]) {
      expect(await list(who)).toEqual([]);
      expect(await api.looks(who, 'mutual')).toEqual([]);
      expect((await write(who, chat, '¿Hola?')).statusCode).toBe(404);
    }
    const ended = async (who: Account) => (await api.send(who, 'GET', '/ended-chats')).json();
    const kept = await ended(bea);
    expect(fitsSchema('EndedChat', kept.chats[0])).toEqual({ ok: true, errors: 'No errors' });
    expect(kept.chats).toMatchObject([{ name: 'Ana' }]);
    expect(await ended(ana)).toEqual({ chats: [] });

    await api.meet(ana, bea);
    expect([await api.cards(ana), await api.cards(bea)]).toEqual([[], []]);
    wait(29 * DAY);
    await api.db.query(`update coincidence set expires_at = $1`, [new Date(Date.now() + DAY)]);
    expect([await api.cards(ana), await api.cards(bea)]).toEqual([[], []]);
    expect(await ended(bea)).toEqual({ chats: [] });
    wait(DAY + 60_000);
    await api.db.query(`update coincidence set expires_at = $1`, [new Date(Date.now() + DAY)]);
    expect([await api.cards(ana), await api.cards(bea)]).toMatchObject([
      [{ name: 'Bea' }],
      [{ name: 'Ana' }],
    ]);
  });

  it('either keeps a message in the hidden copy or refuses it, when it crosses with the end', async () => {
    const { ana, bea, chat } = await pair('cross');
    await write(bea, chat, 'Hola');
    const [sent] = await Promise.all([
      Promise.all([1, 2, 3, 4, 5].map((n) => write(bea, chat, `m${n}`))),
      api.send(ana, 'DELETE', `/chats/${chat}`),
    ]);
    const { rows } = await api.db.query('select messages from ended_chat where keeper = $1', [
      bea.userId,
    ]);
    const accepted = sent.filter(({ statusCode }) => statusCode === 200);
    expect(sent.every(({ statusCode }) => [200, 404].includes(statusCode))).toBe(true);
    expect(rows[0].messages).toHaveLength(accepted.length + 1);
  });
});
