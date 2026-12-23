import { describe, expect, it } from 'vitest';
import { MOVING, MOVING_MS, pace, RESTING_MS } from './interval';
import type { Fix } from './leaving';

const MINUTE = 60_000;
const at = (metres: number, accuracy = 10): Fix => ({
  latitude: 40.41 + metres / 111_195,
  longitude: -3.7,
  accuracy,
});

/** One position a minute, and how often the next is asked for after each. */
const walk = (...fixes: Fix[]) => {
  let state = MOVING;
  return fixes.map((fix, minute) => {
    state = pace(state, fix, minute * MINUTE);
    return state.every;
  });
};

describe('how often the phone looks where it is', () => {
  it('is less after five minutes still, however much the signal trembles', () => {
    const asked = walk(at(0), at(12), at(3), at(15), at(0), at(9), at(4));
    expect(asked).toEqual([...Array(5).fill(MOVING_MS), RESTING_MS, RESTING_MS]);
  });

  it('is the usual one again with the first real movement', () => {
    const asked = walk(at(0), at(0), at(0), at(0), at(0), at(0), at(60), at(60));
    expect(asked.slice(-3)).toEqual([RESTING_MS, MOVING_MS, MOVING_MS]);
  });

  it('stays the usual one while walking slowly', () => {
    const asked = walk(...Array.from({ length: 12 }, (_, minute) => at(minute * 30)));
    expect(new Set(asked)).toEqual(new Set([MOVING_MS]));
  });

  it('does not take a position that says little for a movement, nor for being still', () => {
    const still = [at(0), at(0), at(0), at(0), at(0), at(0)];
    expect(walk(...still, at(400, 500)).at(-1)).toBe(RESTING_MS);
    expect(walk(...Array(8).fill(at(0, 500))).at(-1)).toBe(MOVING_MS);
  });

  it('leaves room for the 90 seconds that a position counts for', () => {
    expect(RESTING_MS).toBeLessThanOrEqual(60_000);
  });
});
