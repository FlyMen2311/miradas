import { describe, expect, it } from 'vitest';
import { appealState } from './appeal';

const decided = new Date('2027-01-10T10:00:00Z');
const end = new Date('2027-07-10T10:00:00Z');

describe('the appeal of a measure', () => {
  it('can be made during six months', () => {
    expect(appealState(decided, null, end)).toBe('possible');
    expect(appealState(decided, null, new Date(end.getTime() + 1))).toBe('too_late');
  });

  it('is made once, and keeps its answer afterwards', () => {
    const later = new Date('2028-01-01T00:00:00Z');
    expect(appealState(decided, { accepted: null }, later)).toBe('waiting');
    expect(appealState(decided, { accepted: true }, later)).toBe('accepted');
    expect(appealState(decided, { accepted: false }, later)).toBe('rejected');
  });
});
