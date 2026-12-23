import type { Chat, Message } from '@miradas/api-client';
import { describe, expect, it, vi } from 'vitest';
import {
  answerTo,
  type ChatServer,
  canSend,
  cleaned,
  dayOf,
  itemsOf,
  lengthOf,
  mayHaveTalked,
  type SendAnswer,
  Thread,
} from './chat-state';

/** A server with its messages, which can lose the network before or after keeping one. */
function setUp(count = 0) {
  const kept: Message[] = [];
  const keep = (text: string, mine = false, id = `other-${kept.length + 1}`) => {
    const same = kept.find((one) => one.id === id);
    if (same) return same;
    const sentAt = new Date(2026, 11, 23, 10, kept.length % 60).toISOString();
    const message = { id, number: kept.length + 1, mine, text, sentAt };
    kept.push(message);
    return message;
  };
  for (let n = 1; n <= count; n++) keep(`m${n}`);
  const fails: ('before' | 'after' | SendAnswer)[] = [];
  const server = {
    messages: vi.fn<ChatServer['messages']>(async ({ before, after }) => {
      if (after !== undefined) {
        const next = kept.filter(({ number }) => number > after);
        return { messages: next.slice(0, 50), more: next.length > 50 };
      }
      const older = kept.filter(({ number }) => number < (before ?? Number.POSITIVE_INFINITY));
      return { messages: older.slice(-50), more: older.length > 50 };
    }),
    send: vi.fn<ChatServer['send']>(async (id, text) => {
      const fail = fails.shift();
      if (fail === 'before') return { failure: 'offline' };
      if (fail && fail !== 'after') return fail;
      const message = keep(text, true, id);
      return fail ? { failure: 'offline' } : { message };
    }),
    read: vi.fn<ChatServer['read']>(async () => true),
  };
  let ids = 0;
  const thread = new Thread(server, () => `mine-${++ids}`);
  const texts = () => thread.state.messages.map(({ text }) => text);
  const settled = () =>
    vi.waitFor(() => expect(thread.state.pending.every((p) => p.failure)).toBe(true));
  return { thread, server, kept, keep, fails, texts, settled };
}

describe('a chat', () => {
  it('opens with the last 50 and goes back to the first, without repeating any', async () => {
    const { thread } = setUp(120);
    await thread.refresh();
    expect([thread.state.messages[0]?.number, thread.state.more]).toEqual([71, true]);
    await Promise.all([thread.older(), thread.older()]);
    expect([thread.state.messages[0]?.number, thread.state.more]).toEqual([21, true]);
    await thread.older();
    await thread.older();
    expect(thread.state.messages.map(({ number }) => number)).toEqual(
      Array.from({ length: 120 }, (_, index) => index + 1),
    );
    expect(thread.state.more).toBe(false);
  });

  it('brings everything new, also after a long time away', async () => {
    const { thread, keep, texts } = setUp(1);
    await thread.refresh();
    for (let n = 2; n <= 130; n++) keep(`m${n}`);
    await Promise.all([thread.refresh(), thread.refresh()]);
    expect(texts()).toHaveLength(130);
  });

  it('shows at once what is written, and keeps the order in which it was', async () => {
    const { thread, texts, settled } = setUp();
    await thread.refresh();
    thread.send('  Hola ');
    thread.send('¿Qué tal?');
    expect(thread.state.pending.map(({ text }) => text)).toEqual(['Hola', '¿Qué tal?']);
    await settled();
    expect(texts()).toEqual(['Hola', '¿Qué tal?']);
    expect(thread.state.pending).toEqual([]);
  });

  it('keeps what could not be sent, and trying again never repeats it', async () => {
    const { thread, fails, kept, texts, settled } = setUp();
    await thread.refresh();
    fails.push('before', 'after');
    thread.send('No sale');
    await settled();
    expect(thread.state.pending).toEqual([{ id: 'mine-1', text: 'No sale', failure: 'offline' }]);
    // This time it arrives, but the answer is lost.
    thread.retry('mine-1');
    await settled();
    expect([kept.length, thread.state.pending.length]).toEqual([1, 1]);
    thread.retry('mine-1');
    await settled();
    expect([texts(), kept.length, thread.state.pending]).toEqual([['No sale'], 1, []]);
  });

  it('takes out of the unsent the one that did arrive, when it comes back in the list', async () => {
    const { thread, fails, texts, settled } = setUp();
    await thread.refresh();
    fails.push('after');
    thread.send('Hola');
    await settled();
    await thread.refresh();
    expect([texts(), thread.state.pending]).toEqual([['Hola'], []]);
  });

  it('asks for what came in between when its own is not the next one', async () => {
    const { thread, keep, texts, settled } = setUp(1);
    await thread.refresh();
    keep('m2');
    keep('m3');
    thread.send('Mío');
    await settled();
    await vi.waitFor(() => expect(texts()).toEqual(['m1', 'm2', 'm3', 'Mío']));
  });

  it('can be written in before it has loaded', async () => {
    const { thread, texts, settled } = setUp(2);
    thread.send('Rápido');
    await settled();
    await thread.refresh();
    expect(texts()).toEqual(['m1', 'm2', 'Rápido']);
  });

  it('says why a message waits, and it can be taken out', async () => {
    const { thread, fails, settled } = setUp();
    await thread.refresh();
    fails.push({ failure: 'too many', wait: 40 });
    thread.send('Otra');
    await settled();
    expect(thread.state.pending).toMatchObject([{ failure: 'too many', wait: 40 }]);
    thread.discard('mine-1');
    expect(thread.state.pending).toEqual([]);
  });

  it('ends without anything left, whether it is noticed on reading or on writing', async () => {
    const one = setUp(3);
    await one.thread.refresh();
    one.thread.draft = 'A medias';
    one.server.messages.mockResolvedValue('gone');
    await one.thread.refresh();
    expect([one.thread.state, one.thread.draft]).toEqual([
      { status: 'gone', messages: [], pending: [], more: false },
      '',
    ]);
    const other = setUp(3);
    await other.thread.refresh();
    other.fails.push('gone');
    other.thread.send('¿Hola?');
    await vi.waitFor(() => expect(other.thread.state.status).toBe('gone'));
    expect(other.thread.state.messages).toEqual([]);
  });

  it('says that it could not be read only if it has nothing to show', async () => {
    const { thread, server, texts } = setUp(2);
    server.messages.mockResolvedValueOnce(null);
    await thread.refresh();
    expect(thread.state.status).toBe('error');
    await thread.refresh();
    server.messages.mockResolvedValueOnce(null);
    await thread.refresh();
    expect([thread.state.status, texts()]).toEqual(['ready', ['m1', 'm2']]);
  });

  it('tells once how far it has been read, and again if it could not be told', async () => {
    const { thread, server, keep } = setUp(2);
    expect(await thread.markRead()).toBe(false);
    await thread.refresh();
    server.read.mockResolvedValueOnce(false);
    expect(await thread.markRead()).toBe(false);
    expect([await thread.markRead(), await thread.markRead()]).toEqual([true, false]);
    keep('m3');
    await thread.refresh();
    await thread.markRead();
    expect(server.read.mock.calls).toEqual([[2], [2], [3]]);
  });

  it('is told as opened although it has no messages', async () => {
    const { thread, server } = setUp();
    await thread.refresh();
    expect(await thread.markRead()).toBe(true);
    expect(server.read.mock.calls).toEqual([[0]]);
  });
});

describe('a text', () => {
  it('goes without what nobody writes', () => {
    expect(cleaned(' a\tb\r\nc\u0000\u001b \n')).toBe('a b\nc');
    expect(lengthOf(' 👩‍👩‍👧 ')).toBe(5);
  });

  it('can be sent with something to read and up to 1,000 characters', () => {
    expect([canSend('Hola'), canSend('🙂'.repeat(1000)), canSend(` ${'a'.repeat(1000)} `)]).toEqual(
      [true, true, true],
    );
    for (const text of ['', ' \n', '\u200b', 'a'.repeat(1001)]) expect(canSend(text)).toBe(false);
  });
});

describe('the answer to a message', () => {
  const message: Message = { id: 'a', number: 1, mine: true, text: 'Hola', sentAt: '' };
  it('says whether it arrived, may arrive or cannot', () => {
    expect(answerTo(200, message, null)).toEqual({ message });
    expect(answerTo(404, undefined, null)).toBe('gone');
    expect(answerTo(403, undefined, null)).toEqual({ failure: 'refused' });
    expect(answerTo(409, undefined, null)).toEqual({ failure: 'unanswered' });
    expect(answerTo(429, undefined, '12')).toEqual({ failure: 'too many', wait: 12 });
    expect(answerTo(429, undefined, null)).toEqual({ failure: 'too many', wait: 60 });
    expect([answerTo(undefined, undefined, null), answerTo(500, undefined, null)]).toEqual([
      { failure: 'offline' },
      { failure: 'offline' },
    ]);
  });
});

describe('what goes with a report', () => {
  it('is said unless it is known that nobody has written', () => {
    const message: Message = { id: 'm', number: 1, mine: false, text: 'Hola', sentAt: '' };
    const silent: Chat = { id: 'a', name: '', age: 30, ticket: '', unread: 0, opened: false };
    expect(mayHaveTalked([silent], 'a')).toBe(false);
    expect(mayHaveTalked([{ ...silent, last: message }], 'a')).toBe(true);
    expect([mayHaveTalked([silent], 'b'), mayHaveTalked(undefined, 'a')]).toEqual([true, true]);
  });
});

describe('the days', () => {
  it('head their messages, and the latest is first', () => {
    const at = (day: number, hour: number) => new Date(2026, 11, day, hour).toISOString();
    const message = (number: number, sentAt: string): Message => ({
      id: `${number}`,
      number,
      mine: false,
      text: '',
      sentAt,
    });
    const items = itemsOf({
      status: 'ready',
      more: false,
      messages: [message(1, at(21, 23)), message(2, at(22, 0)), message(3, at(22, 9))],
      pending: [{ id: 'p', text: 'x' }],
    });
    expect(items.map((item) => (item.kind === 'day' ? 'day' : item.key))).toEqual([
      'p',
      '3',
      '2',
      'day',
      '1',
      'day',
    ]);
  });

  it('are called by their name when they are near', () => {
    const now = new Date(2026, 11, 23, 0, 5);
    expect(dayOf(new Date(2026, 11, 23, 0, 1), now)).toBe('today');
    expect(dayOf(new Date(2026, 11, 22, 0, 1), now)).toBe('yesterday');
    expect(dayOf(new Date(2026, 11, 21, 23, 59), now)).toBe('before');
  });
});
