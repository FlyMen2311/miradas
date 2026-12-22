import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  answerStatus,
  type HealthRequest,
  nextStatus,
  probeServer,
  SERVER_TIMEOUT_MS,
  type ServerStatus,
} from './server-status';

describe('nextStatus', () => {
  it('starts checking and goes to ready on a 200', () => {
    expect(nextStatus('checking', { type: 'answered', httpStatus: 200 })).toBe('ready');
  });

  it.each([
    ['a 503', { type: 'answered', httpStatus: 503 }],
    ['a network error', { type: 'failed' }],
    ['the 10 s limit', { type: 'timedOut' }],
  ] as const)('goes to unreachable on %s', (_, event) => {
    expect(nextStatus('checking', event)).toBe('unreachable');
  });

  it('goes back to checking on retry', () => {
    expect(nextStatus('unreachable', { type: 'retry' })).toBe('checking');
  });

  it.each<ServerStatus>(['ready', 'unreachable'])(
    'stays %s when a late answer arrives: nothing asks again by itself',
    (state) => {
      expect(nextStatus(state, { type: 'answered', httpStatus: 200 })).toBe(state);
      expect(nextStatus(state, { type: 'failed' })).toBe(state);
      expect(nextStatus(state, { type: 'timedOut' })).toBe(state);
    },
  );
});

describe('probeServer', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('gives up after 10 s and aborts the request', async () => {
    expect(SERVER_TIMEOUT_MS).toBe(10_000);
    let aborted = false;
    const request: HealthRequest = (signal) =>
      new Promise((_, reject) => {
        signal.addEventListener('abort', () => {
          aborted = true;
          reject(new Error('aborted'));
        });
      });
    const event = probeServer(request);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await event).toEqual({ type: 'timedOut' });
    expect(aborted).toBe(true);
  });

  it('gives up after 10 s even if the request ignores the abort', async () => {
    const event = probeServer(() => new Promise<number>(() => {}));
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await event).toEqual({ type: 'timedOut' });
  });

  it('reports the status code of an answer', async () => {
    expect(await probeServer(async () => 503)).toEqual({ type: 'answered', httpStatus: 503 });
  });

  it('reports a network error as failed, asking only once', async () => {
    const request = vi.fn<HealthRequest>(async () => {
      throw new TypeError('Network request failed');
    });
    expect(await probeServer(request)).toEqual({ type: 'failed' });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(request).toHaveBeenCalledTimes(1);
  });
});

describe('answerStatus', () => {
  it('keeps a 200 whose body says the server is ok', () => {
    expect(answerStatus(200, { status: 'ok', checks: { database: 'ok' } })).toBe(200);
  });

  it('keeps a 503 as it is', () => {
    expect(answerStatus(503, { status: 'unavailable', checks: { database: 'down' } })).toBe(503);
  });

  it.each([
    ['a login page of a hotel Wi-Fi', '<html>Sign in</html>'],
    ['a body cut short', undefined],
    ['another JSON', { hello: 'world' }],
  ])('refuses a 200 with %s: it is not our server answering', (_, body) => {
    expect(() => answerStatus(200, body)).toThrow();
  });
});
