import { describe, expect, it } from 'vitest';
import { judge, type Last } from './position';

const NOW = new Date('2026-12-22T12:00:00Z');
const cafe = { latitude: 40.4169, longitude: -3.7035 };
const fix = { ...cafe, accuracy: 20, simulated: false };
const paris = { latitude: 48.8566, longitude: 2.3522 };
const last = (jumped = false): Last => ({ ...cafe, at: new Date(NOW.getTime() - 30_000), jumped });

describe('judging a position', () => {
  it('takes a precise one, the first or near the last', () => {
    expect(judge(null, fix, NOW)).toBe('good');
    expect(judge(last(), fix, NOW)).toBe('good');
    expect(judge(last(true), fix, NOW)).toBe('good');
  });

  it('ignores one that is not precise', () => {
    expect(judge(null, { ...fix, accuracy: 65 }, NOW)).toBe('good');
    expect(judge(null, { ...fix, accuracy: 66 }, NOW)).toBe('imprecise');
  });

  it('does not trust one that was made up, however precise', () => {
    expect(judge(last(), { ...fix, simulated: true }, NOW)).toBe('false');
    expect(judge(null, { ...fix, accuracy: 900, simulated: true }, NOW)).toBe('false');
  });

  it('forgives one impossible jump, and not two in a row', () => {
    expect(judge(last(), { ...fix, ...paris }, NOW)).toBe('jump');
    expect(judge(last(true), { ...fix, ...paris }, NOW)).toBe('false');
  });

  it('believes a fast train', () => {
    // 2.5 km in 30 s: 300 km/h.
    expect(judge(last(), { ...fix, latitude: cafe.latitude + 0.0225 }, NOW)).toBe('good');
    // 3.3 km: 400 km/h.
    expect(judge(last(), { ...fix, latitude: cafe.latitude + 0.03 }, NOW)).toBe('jump');
  });
});
