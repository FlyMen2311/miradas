import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Fix } from './leaving';
import { type Kept, minutesLeft, type ServerVisibility, Visibility } from './visibility-state';

const MINUTE = 60_000;
const START = Date.parse('2026-12-22T12:00:00Z');
const here: Fix = { latitude: 40.4169, longitude: -3.7035, accuracy: 10 };
const away: Fix = { ...here, latitude: here.latitude + 0.01 };

let now: number;
/** What the server has: null when it cannot be reached. */
let server: { visibility: ServerVisibility } | null;
let kept: Kept | null;
let fix: ((fix: Fix, simulated: boolean) => void) | null;
let sendAnswer: 'sent' | 'ended' | 'lost';
let sent: number;

const locations = {
  start: vi.fn(async (onFix: (fix: Fix, simulated: boolean) => void, _until: number) => {
    fix = onFix;
  }),
  every: vi.fn(async (_ms: number) => {}),
  stop: vi.fn(async () => {
    fix = null;
  }),
};

function phone(id = 'mine') {
  return new Visibility({
    server: {
      start: async (minutes) => {
        if (!server) return 'offline';
        server.visibility = { id, until: now + minutes * MINUTE };
        return { id };
      },
      read: async () => server && { current: server.visibility },
      hide: async () => {
        if (!server) return false;
        server.visibility = null;
        return true;
      },
      send: async () => {
        sent += 1;
        return sendAnswer;
      },
    },
    locations,
    memory: {
      read: async () => kept,
      write: async (value) => {
        kept = value;
      },
    },
    now: () => now,
  });
}

beforeEach(() => {
  now = START;
  server = { visibility: null };
  kept = null;
  fix = null;
  sendAnswer = 'sent';
  sent = 0;
  vi.clearAllMocks();
});

/** Lets everything that was started finish. */
const settled = () => new Promise((resolve) => setTimeout(resolve));

async function position(value: Fix, after = 30_000) {
  now += after;
  fix?.(value, false);
  await settled();
}

describe('from this phone', () => {
  it('is visible until the chosen time, and then hidden with the reason', async () => {
    const mine = phone();
    expect(await mine.start(30, false)).toBe('started');
    expect(mine.state).toEqual({ status: 'visible', until: START + 30 * MINUTE });
    await position(here);
    expect(sent).toBe(1);
    await position(here, 30 * MINUTE);
    expect(sent).toBe(1);
    expect(mine.state).toEqual({ status: 'hidden', ended: 'time' });
    expect(locations.stop).toHaveBeenCalled();
  });

  it('sends one position every half a minute, however many the phone gives', async () => {
    await phone().start(30, false);
    await position(here);
    for (let second = 0; second < 25; second += 1) await position(here, 1_000);
    expect(sent).toBe(1);
    await position(here, 5_000);
    expect(sent).toBe(2);
  });

  it('tells the system until when, so that it ends without the app open', async () => {
    const mine = phone();
    await mine.start(30, false);
    expect(locations.start.mock.calls[0]?.[1]).toBe(START + 30 * MINUTE);
    // The system's warning, without any position.
    now += 30 * MINUTE;
    await mine.refresh();
    expect(mine.state).toEqual({ status: 'hidden', ended: 'time' });
    expect(server?.visibility).toBeNull();
  });

  it('looks less often when still, and as before when it moves', async () => {
    await phone().start(60, false);
    for (let minute = 0; minute < 8; minute += 1) await position(here, MINUTE);
    expect(locations.every.mock.calls).toEqual([[60_000]]);
    await position({ ...here, latitude: here.latitude + 0.001 }, MINUTE);
    expect(locations.every.mock.calls).toEqual([[60_000], [30_000]]);
    expect(sent).toBe(9);
  });

  it('sends less often when still, also a phone that gives a position every second', async () => {
    await phone().start(60, false);
    for (let second = 0; second < 5 * 60; second += 1) await position(here, 1_000);
    sent = 0;
    for (let second = 0; second < 4 * 60; second += 1) await position(here, 1_000);
    expect(sent).toBeLessThanOrEqual(5);
    expect(sent).toBeGreaterThanOrEqual(4);
  });

  it('starts each turn looking as often as always', async () => {
    const mine = phone();
    await mine.start(60, false);
    for (let minute = 0; minute < 8; minute += 1) await position(here, MINUTE);
    await mine.hide();
    await mine.start(60, false);
    sent = 0;
    await position(here);
    await position(here);
    expect(sent).toBe(2);
  });

  it('stays hidden if the server or the location cannot start', async () => {
    server = null;
    const mine = phone();
    expect(await mine.start(30, false)).toBe('offline');
    expect(mine.state.status).not.toBe('visible');

    server = { visibility: null };
    locations.start.mockRejectedValueOnce(new Error('no location'));
    expect(await mine.start(30, false)).toBe('location');
    expect(mine.state.status).toBe('hidden');
    expect(server.visibility).toBeNull();
  });

  it('is not undone by coming back to the app while it starts', async () => {
    const mine = phone();
    const started = mine.start(30, false);
    await mine.refresh();
    expect(await started).toBe('started');
    await settled();
    expect(mine.state.status).toBe('visible');
    expect(server?.visibility?.id).toBe('mine');
    expect(fix).not.toBeNull();
  });

  it('ends when leaving the place, unless travelling', async () => {
    const mine = phone();
    await mine.start(30, false);
    for (const at of [here, away, away]) await position(at);
    expect(mine.state).toEqual({ status: 'hidden', ended: 'left' });
    expect(server?.visibility).toBeNull();
    expect(kept?.ended).toBe('left');

    await mine.start(30, true);
    for (const at of [here, away, away]) await position(at);
    expect(mine.state.status).toBe('visible');
  });

  it('stops sending when the server says it is over, and goes on when a position is lost', async () => {
    const mine = phone();
    await mine.start(30, false);
    sendAnswer = 'lost';
    await position(here);
    expect(mine.state.status).toBe('visible');
    sendAnswer = 'ended';
    await position(here);
    expect(mine.state).toEqual({ status: 'hidden', ended: 'interrupted' });
    expect(fix).toBeNull();
  });

  it('hides at once, and without a connection says so and tells the server later', async () => {
    const mine = phone();
    await mine.start(30, false);
    const { visibility } = server ?? {};
    server = null;
    expect(await mine.hide()).toBe(false);
    expect(fix).toBeNull();
    expect(mine.state).toEqual({ status: 'hidden', ended: 'pending', untold: true });
    server = { visibility: visibility ?? null };
    await mine.refresh();
    expect(server.visibility).toBeNull();
    expect(mine.state).toEqual({ status: 'hidden' });
  });
});

describe('opening the app', () => {
  it('hides who was visible from this phone, which is no longer sending', async () => {
    await phone().start(30, false);
    const reopened = phone();
    await reopened.refresh();
    expect(server?.visibility).toBeNull();
    expect(reopened.state).toEqual({ status: 'hidden', ended: 'interrupted' });
  });

  it('leaves alone the visibility of another phone, and can hide it', async () => {
    await phone('theirs').start(60, false);
    kept = null;
    const other = phone();
    await other.refresh();
    expect(other.state).toEqual({ status: 'visible', until: START + 60 * MINUTE });
    expect(await other.hide()).toBe(true);
    expect(server?.visibility).toBeNull();
  });

  it('tells why it ended while the app was closed, once', async () => {
    await phone().start(30, false);
    if (server) server.visibility = null;
    now += 31 * MINUTE;
    const reopened = phone();
    await reopened.refresh();
    expect(reopened.state).toEqual({ status: 'hidden', ended: 'time' });
    reopened.dismiss();
    await settled();
    const again = phone();
    await again.refresh();
    expect(again.state).toEqual({ status: 'hidden' });
  });

  it('does not claim to know without a connection', async () => {
    server = null;
    const mine = phone();
    await mine.refresh();
    expect(mine.state).toEqual({ status: 'unknown' });
  });

  it('still tells the server after the notice was read, by hand or having left', async () => {
    for (const leaves of [false, true]) {
      server = { visibility: null };
      const mine = phone();
      await mine.start(60, false);
      const { visibility } = server;
      if (leaves) {
        await position(here);
        await position(away);
        server = null;
        await position(away);
      } else {
        server = null;
        await mine.hide();
      }
      await mine.dismiss();
      expect(mine.state).toEqual({ status: 'hidden', untold: true });
      server = { visibility };
      await mine.refresh();
      expect(server.visibility).toBeNull();
      expect(mine.state).toEqual({ status: 'hidden' });
    }
  });

  it('hides the visibility of another phone later, if there was no connection', async () => {
    const visibility = { id: 'other', until: now + 60 * MINUTE };
    server = { visibility };
    const mine = phone();
    await mine.refresh();
    server = null;
    await mine.hide();
    server = { visibility };
    await mine.refresh();
    expect(server.visibility).toBeNull();
    expect(mine.state).toEqual({ status: 'hidden' });
  });

  it('undoes a start whose answer was lost', async () => {
    server = null;
    const mine = phone();
    expect(await mine.start(60, false)).toBe('offline');
    await settled();
    expect(mine.state).toEqual({ status: 'hidden', untold: true });
    server = { visibility: { id: 'orphan', until: now + 60 * MINUTE } };
    await mine.refresh();
    expect(server.visibility).toBeNull();
    expect(mine.state).toEqual({ status: 'hidden' });
  });

  it('forgets everything when the session ends', async () => {
    const mine = phone();
    await mine.start(30, false);
    await mine.forget();
    expect([fix, kept, mine.state]).toEqual([null, null, { status: 'unknown' }]);
  });
});

it('counts the minutes left, rounding up', () => {
  expect(
    [30 * MINUTE, 29 * MINUTE + 1, MINUTE, 1, 0, -5].map((left) => minutesLeft(left, 0)),
  ).toEqual([30, 30, 1, 1, 0, 0]);
});
