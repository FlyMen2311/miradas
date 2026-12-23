import { describe, expect, it } from 'vitest';
import { allowance, arrival, heldUntil, whenOf } from './look';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const NOW = new Date('2026-12-23T10:00:00Z');
const later = (ms: number) => new Date(NOW.getTime() + ms);

describe('a look', () => {
  it('says only when, and nothing written', () => {
    expect([whenOf({ when: 'now' }), whenOf({ when: 'apart' })]).toEqual(['now', 'apart']);
    for (const body of [{}, null, 'now', { when: 'later' }, { when: 'now', text: 'Hola' }]) {
      expect(whenOf(body)).toBeNull();
    }
  });

  it('arrives at once, or after 15 minutes apart', () => {
    expect(arrival('now', NOW)).toEqual(NOW);
    expect(arrival('apart', NOW)).toEqual(later(15 * MINUTE));
  });

  it('waits 15 minutes more while they are together, and never past 24 hours after being sent', () => {
    expect(heldUntil(NOW, later(HOUR))).toEqual(later(HOUR + 15 * MINUTE));
    expect(heldUntil(NOW, later(23.9 * HOUR))).toEqual(later(24 * HOUR));
  });
});

describe('how many are left', () => {
  const spent = (...hoursAgo: number[]) => hoursAgo.map((hours) => later(-hours * HOUR));

  it('is five in 24 hours, and says when the next comes only if there is none', () => {
    expect(allowance([], NOW)).toEqual({ left: 5 });
    expect(allowance(spent(1, 2, 3, 23.9), NOW)).toEqual({ left: 1 });
    expect(allowance(spent(3, 1, 20, 2, 4), NOW)).toEqual({ left: 0, nextAt: later(4 * HOUR) });
  });

  it('gives each one back 24 hours after it was sent', () => {
    expect(allowance(spent(1, 2, 3, 4, 24), NOW)).toEqual({ left: 1 });
  });
});
