import { describe, expect, it, vi } from 'vitest';
import { answered } from './answered';

describe('a request with a time limit', () => {
  it('gives the answer that arrives in time', async () => {
    await expect(answered(async () => 'ok')).resolves.toBe('ok');
  });

  it('gives nothing when the request fails', async () => {
    await expect(answered(() => Promise.reject(new Error('no network')))).resolves.toBeUndefined();
  });

  it('gives up after the limit, even if the request ignores being aborted', async () => {
    vi.useFakeTimers();
    let signal: AbortSignal | undefined;
    const result = answered((given) => {
      signal = given;
      return new Promise<string>(() => {});
    });
    await vi.advanceTimersByTimeAsync(10_000);
    await expect(result).resolves.toBeUndefined();
    expect(signal?.aborted).toBe(true);
    vi.useRealTimers();
  });
});
