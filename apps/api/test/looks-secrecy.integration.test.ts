import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MoveLooks } from '../src/modules/encounters/application/move-looks';
import { type Account, startMeetingApp } from './meeting-app';

const HOUR = 60 * 60_000;

/**
 * Principle II: a refusal is not told. Whoever looks receives the same, byte for byte but for what is random, whatever
 * the other person does (FR-005, SC-003).
 */
describe('what the sender can tell', () => {
  let api: Awaited<ReturnType<typeof startMeetingApp>>;
  beforeAll(async () => {
    api = await startMeetingApp();
  });
  afterAll(() => api?.stop());
  beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'] }));
  afterEach(() => void vi.useRealTimers());

  type Case = {
    before?: (other: Account, id: string) => unknown;
    after?: (other: Account) => unknown;
  };
  const received = async (other: Account) => (await api.looks(other, 'received'))[0]?.id;
  const CASES: Record<string, Case> = {
    'not opened': {},
    seen: {
      after: async (other) => {
        await api.send(other, 'GET', '/looks');
        await api.send(other, 'GET', `/looks/received/${await received(other)}/photo`);
      },
    },
    'let pass': {
      after: async (other) =>
        api.send(other, 'PUT', `/looks/received/${await received(other)}/pass`),
    },
    'taken out of «Cerca» before': {
      before: (other, id) => api.send(other, 'PUT', `/nearby/${id}/dismissal`),
    },
    'taken out of «Cerca» after': {
      after: async (other) =>
        api.send(other, 'PUT', `/nearby/${(await api.cards(other))[0]?.id}/dismissal`),
    },
    'disappeared from «Cerca» after': { after: (other) => api.send(other, 'DELETE', '/nearby') },
  };

  /** Everything the sender can ask for, with the random parts named. */
  async function everything(who: Account) {
    const answers = [];
    for (const path of ['/looks', '/looks/sent', '/looks/received', '/looks/mutual']) {
      const { statusCode, body, headers } = await api.send(who, 'GET', path);
      const { date, 'x-request-id': _, ...rest } = headers;
      answers.push({
        path,
        statusCode,
        headers: { ...rest, 'content-length': undefined },
        body: body
          .replace(/"id":"[^"]+"/g, '"id"')
          .replace(/"ticket":"[^"]+"/g, '"ticket"')
          .replace(/"nextAt":"[^"]+"/g, '"nextAt"'),
      });
    }
    const [sent] = await api.looks(who, 'sent');
    if (sent) {
      const photo = await api.send(who, 'GET', `/looks/sent/${sent.id}/photo`);
      answers.push({ path: 'photo', statusCode: photo.statusCode });
    }
    return answers;
  }

  it('is the same in every case, for five days, with either way of sending', async () => {
    const start = Date.now();
    const seen = new Map<string, string[]>();
    for (const when of ['now', 'apart']) {
      for (const [name, { before, after }] of Object.entries(CASES)) {
        vi.setSystemTime(start);
        const key = `${when}, ${name}`;
        const ana = await api.person(`${seen.size}-a@x.test`, 'Ana');
        const bea = await api.person(`${seen.size}-b@x.test`, 'Bea');
        api.photo(bea);
        const id = await api.meet(ana, bea);
        await before?.(bea, id);
        const steps: unknown[] = [];
        const sent = await api.send(ana, 'PUT', `/nearby/${id}/look`, { when });
        steps.push([sent.statusCode, sent.body], await everything(ana));
        vi.setSystemTime(start + HOUR);
        await after?.(bea);
        for (const hours of [1, 23, 71.9, 73, 95.9, 96.1, 120]) {
          vi.setSystemTime(start + hours * HOUR);
          await api.app.get(MoveLooks, { strict: false }).execute();
          steps.push(await everything(ana));
        }
        seen.set(
          key,
          steps.map((step) => JSON.stringify(step)),
        );
      }
    }
    const [[, expected] = ['', []], ...others] = seen;
    for (const [name, steps] of others) expect(steps, name).toEqual(expected);
    // It is shown until the fourth day, and says nothing of times.
    expect(expected.filter((step) => step.includes('Bea'))).toHaveLength(6);
    expect(expected.join()).not.toMatch(/\d{4}-\d\d-\d\d|arriv|passed|latitude|distance/i);
  }, 90_000);

  it('does not come out when the one who let it pass had a look on its way', async () => {
    const ana = await api.person('way-a@x.test', 'Ana');
    const bea = await api.person('way-b@x.test', 'Bea');
    const id = await api.meet(ana, bea);
    await api.send(ana, 'PUT', `/nearby/${id}/look`, { when: 'apart' });
    await api.send(bea, 'PUT', `/nearby/${id}/look`, { when: 'now' });
    await api.send(ana, 'PUT', `/looks/received/${await received(ana)}/pass`);
    for (const hours of [1, 24, 48, 97]) {
      vi.setSystemTime(Date.now() + hours * HOUR);
      await api.app.get(MoveLooks, { strict: false }).execute();
      // Neither a look that did not become mutual, nor a mutual one she did not want.
      expect([await api.looks(bea, 'received'), await api.looks(bea, 'mutual')]).toEqual([[], []]);
    }
  });

  it('does not come out either when they meet again and the other one looks', async () => {
    const start = Date.now();
    for (const refused of [true, false]) {
      vi.setSystemTime(start);
      const ana = await api.person(`change-a-${refused}@x.test`, 'Ana');
      const bea = await api.person(`change-b-${refused}@x.test`, 'Bea');
      const id = await api.meet(ana, bea);
      await api.send(bea, 'PUT', `/nearby/${id}/look`, { when: 'now' });
      if (refused) await api.send(ana, 'PUT', `/looks/received/${await received(ana)}/pass`);
      // Past the three days to answer, and before the four that Bea reads «Enviada».
      vi.setSystemTime(start + 80 * HOUR);
      await api.meet(ana, bea, -80);
      const again = await api.send(ana, 'PUT', `/nearby/${id}/look`, { when: 'now' });
      expect(again.statusCode).toBe(204);
      expect(await api.looks(bea, 'mutual')).toHaveLength(1);
    }
  });
});
