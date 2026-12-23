import { describe, expect, it } from 'vitest';
import { byUrgency, type Case, dueAt, hides, type OpenReport, type Reason } from './reports';

const now = new Date('2027-01-31T10:00:00Z');
const ago = (hours: number) => new Date(now.getTime() - hours * 3_600_000);
let id = 0;
const report = (reporter: string | null, reason: Reason = 'photo', hours = 1): OpenReport => ({
  id: String(++id),
  reporter,
  reason,
  createdAt: ago(hours),
});

describe('being out of sight before anyone reads the reports', () => {
  it('takes one for looking under 18, unless the age was proved', () => {
    expect(hides([report('a', 'underage')], false, now)).toBe('underage');
    expect(hides([report('a', 'underage')], true, now)).toBeNull();
  });

  it('takes three different people for anything else', () => {
    expect(hides([report('a', 'harassment'), report('b')], false, now)).toBeNull();
    expect(hides([report('a'), report('b'), report('b'), report('a')], false, now)).toBeNull();
    expect(hides([report('a', 'harassment'), report('b'), report('c')], false, now)).toBe('photo');
  });

  it('counts all the accounts that are gone as one', () => {
    expect(hides([report(null), report(null), report(null), report('a')], false, now)).toBeNull();
    expect(hides([report(null), report('a'), report('b')], false, now)).toBe('photo');
  });

  it('counts thirty days', () => {
    const month = 30 * 24;
    expect(hides([report('a'), report('b'), report('c', 'photo', month)], false, now)).toBeNull();
    expect(hides([report('a'), report('b'), report('c', 'photo', month - 1)], false, now)).toBe(
      'photo',
    );
  });
});

describe('the order of the reports', () => {
  const of = (hidden: boolean, ...reports: OpenReport[]): Case => ({ reports, hidden });

  it('puts age first, then harassment, then the oldest', () => {
    const age = of(true, report('a', 'underage', 1));
    const harassment = of(false, report('a', 'photo', 2), report('b', 'harassment', 1));
    const old = of(false, report('a', 'photo', 60));
    const recent = of(false, report('a', 'other', 3));
    expect([recent, old, harassment, age].sort(byUrgency)).toEqual([age, harassment, old, recent]);
  });

  it('gives 24 hours to what is urgent or keeps someone out of sight, and 72 to the rest', () => {
    expect(dueAt(of(false, report('a', 'harassment', 0)))).toEqual(ago(-24));
    expect(dueAt(of(false, report('a', 'photo', 0)))).toEqual(ago(-72));
    expect(dueAt(of(true, report('a', 'photo', 0)))).toEqual(ago(-24));
    expect(dueAt(of(false, report('a', 'photo', 60), report('b', 'harassment', 0)))).toEqual(
      ago(-12),
    );
  });
});
