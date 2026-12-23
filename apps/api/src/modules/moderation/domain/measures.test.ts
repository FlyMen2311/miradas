import { describe, expect, it } from 'vitest';
import {
  appealEnds,
  isLive,
  isPossible,
  measureExpires,
  type Restriction,
  restrictionAfter,
  suspensionFrom,
} from './measures';

const now = new Date('2027-01-10T10:00:00Z');
const inDays = (days: number) => new Date(now.getTime() + days * 86_400_000);
const hidden: Restriction = { kind: 'hidden', until: null, why: 'underage' };
const forever: Restriction = { kind: 'suspended', until: null, why: 'harassment' };

describe('what a measure does', () => {
  it('suspends for seven days or for ever', () => {
    expect(restrictionAfter('week', 'photo', null, now)).toEqual({
      kind: 'suspended',
      until: inDays(7),
      why: 'photo',
    });
    expect(restrictionAfter('forever', 'other', hidden, now)).toEqual({
      kind: 'suspended',
      until: null,
      why: 'other',
    });
  });

  it('never shortens a suspension with a lesser one', () => {
    expect(restrictionAfter('week', 'photo', forever, now)).toEqual(forever);
    expect(restrictionAfter('age_check', 'underage', forever, now)).toEqual(forever);
    expect(restrictionAfter('warning', 'photo', forever, now)).toEqual(forever);
  });

  it('counts a new week from now, and an ended one as none', () => {
    const almostOver: Restriction = { kind: 'suspended', until: inDays(1), why: 'photo' };
    expect(restrictionAfter('week', 'harassment', almostOver, now)?.until).toEqual(inDays(7));
    const over: Restriction = { kind: 'suspended', until: now, why: 'photo' };
    expect(isLive(over, now)).toBe(false);
    expect(restrictionAfter('warning', 'photo', over, now)).toBeNull();
  });

  it('keeps out of sight whoever has to prove their age, and nobody after a lesser measure', () => {
    expect(restrictionAfter('age_check', 'underage', null, now)).toEqual(hidden);
    for (const measure of ['warning', 'photo_removed', 'name_removed'] as const) {
      expect(restrictionAfter(measure, 'photo', hidden, now)).toBeNull();
    }
  });
});

describe('the time to appeal', () => {
  it('is six months, to the last day of a shorter month', () => {
    expect(appealEnds(now)).toEqual(new Date('2027-07-10T10:00:00Z'));
    expect(appealEnds(new Date('2026-08-31T10:00:00Z'))).toEqual(new Date('2027-02-28T10:00:00Z'));
  });
});

describe('what can be decided and how long it is kept', () => {
  it('is only the way back once the account is gone, and never the age twice', () => {
    expect(isPossible('forever', false, false)).toBe(true);
    expect(isPossible('warning', false, false)).toBe(false);
    expect(isPossible('age_check', true, false)).toBe(true);
    expect(isPossible('age_check', true, true)).toBe(false);
  });

  it('is a year, or as long as the account of whoever is suspended for good', () => {
    const year = new Date('2028-01-10T10:00:00Z');
    expect(measureExpires('warning', true, now)).toEqual(year);
    expect(measureExpires('forever', true, now)).toBeNull();
    expect(measureExpires('forever', false, now)).toEqual(year);
  });
});

describe('what is left when a measure is annulled', () => {
  const week = (days: number) => ({
    kind: 'week' as const,
    rule: 'photo' as const,
    createdAt: inDays(days),
  });

  it('is the suspension that ends last, or none', () => {
    expect(suspensionFrom([], now)).toBeNull();
    expect(suspensionFrom([week(-8), { ...week(-1), kind: 'warning' }], now)).toBeNull();
    expect(suspensionFrom([week(-1), week(-3)], now)?.until).toEqual(inDays(6));
    const good = { kind: 'forever' as const, rule: 'other' as const, createdAt: inDays(-30) };
    expect(suspensionFrom([week(-1), good], now)).toEqual({
      kind: 'suspended',
      until: null,
      why: 'other',
    });
  });
});
