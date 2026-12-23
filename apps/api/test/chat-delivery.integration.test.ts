import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { type Account, startMeetingApp } from './meeting-app';

let api: Awaited<ReturnType<typeof startMeetingApp>>;
let url: string;
beforeAll(async () => {
  api = await startMeetingApp();
  url = await api.listen();
});
afterAll(() => api?.stop());
beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'] }));
afterEach(() => void vi.useRealTimers());

const MESSAGES = 1000;

it('delivers 1,000 messages through cuts and repeats: none lost, none twice, one order', async () => {
  const ana = await api.person('delivery-a@x.test', 'Ana');
  const bea = await api.person('delivery-b@x.test', 'Bea');
  const chat = await api.join(ana, bea);
  /** Null if the connection was cut before the answer, as on a phone that loses its network. */
  const attempt = async ({ cookie }: Account, id: string, text: string, cutAfter?: number) => {
    try {
      const answer = await fetch(`${url}/v1/chats/${chat}/messages/${id}`, {
        method: 'PUT',
        headers: { cookie, 'content-type': 'application/json' },
        body: JSON.stringify({ text }),
        ...(cutAfter === undefined ? {} : { signal: AbortSignal.timeout(cutAfter) }),
      });
      return answer.status;
    } catch {
      return null;
    }
  };

  let cuts = 0;
  const wrote: Record<string, string[]> = { ana: [], bea: [] };
  const send = async (name: 'ana' | 'bea', n: number) => {
    const who = name === 'ana' ? ana : bea;
    const [id, text] = [randomUUID(), `${name} ${n}`];
    // One in three is cut at some point: before arriving, while it is being kept or on the way back.
    if (n % 3 === 0 && (await attempt(who, id, text, n % 12)) === null) cuts++;
    const statuses = await Promise.all(
      Array.from({ length: n % 5 === 0 ? 2 : 1 }, () => attempt(who, id, text)),
    );
    expect(statuses.every((status) => status === 200)).toBe(true);
    wrote[name]?.push(text);
  };
  for (let n = 0; n < MESSAGES / 2; n++) {
    vi.setSystemTime(Date.now() + 3000);
    await Promise.all([send('ana', n), send('bea', n)]);
  }

  const readAll = async (who: Account) => {
    const all: { number: number; mine: boolean; text: string }[] = [];
    for (let more = true; more; ) {
      const after = all.at(-1)?.number ?? 0;
      const page = (await api.send(who, 'GET', `/chats/${chat}/messages?after=${after}`)).json();
      all.push(...page.messages);
      more = page.more;
    }
    return all;
  };
  const [hers, theirs] = [await readAll(ana), await readAll(bea)];
  expect(cuts).toBeGreaterThan(10);
  expect(hers.map(({ number }) => number)).toEqual(
    Array.from({ length: MESSAGES }, (_, index) => index + 1),
  );
  expect(theirs.map(({ text }) => text)).toEqual(hers.map(({ text }) => text));
  expect(hers.filter(({ mine }) => mine).map(({ text }) => text)).toEqual(wrote.ana);
  expect(theirs.filter(({ mine }) => mine).map(({ text }) => text)).toEqual(wrote.bea);
}, 90_000);
