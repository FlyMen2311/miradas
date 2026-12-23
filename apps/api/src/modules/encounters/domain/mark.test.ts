import { describe, expect, it } from 'vitest';
import { heldApart, lastTogetherBefore, MARK, markEnds } from './mark';

const MINUTE = 60_000;
const NOW = new Date('2026-12-23T12:00:00Z');
const later = (ms: number) => new Date(NOW.getTime() + ms);

describe('a mark', () => {
  it('lasts 90 days, and there are 20 at most', () => {
    expect(markEnds(NOW)).toEqual(new Date('2027-03-23T12:00:00Z'));
    expect(MARK.most).toBe(20);
  });
});

describe('meeting again', () => {
  it('takes 15 minutes apart and the 5 it takes to meet', () => {
    expect(lastTogetherBefore(NOW)).toEqual(later(-20 * MINUTE));
  });

  it('is told 15 minutes after being apart, and a day later in any case', () => {
    const latest = later(24 * 60 * MINUTE);
    expect(heldApart(latest, NOW)).toEqual(later(15 * MINUTE));
    expect(heldApart(latest, later(23.9 * 60 * MINUTE))).toEqual(latest);
  });
});
