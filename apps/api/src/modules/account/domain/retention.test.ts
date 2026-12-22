import { describe, expect, it } from 'vitest';
import { limits, removalDate } from './retention';

describe('how long accounts are kept', () => {
  const now = new Date('2030-01-31T12:00:00Z');

  it('counts back from now', () => {
    const found = limits(now);
    expect(found.unfinishedSince).toEqual(new Date('2030-01-24T12:00:00Z'));
    expect(found.removeSeenBefore).toEqual(new Date('2028-02-01T12:00:00Z'));
    expect(found.removeWarnedBefore).toEqual(new Date('2030-01-01T12:00:00Z'));
    expect(found.objectsNotedBefore).toEqual(new Date('2030-01-31T11:00:00Z'));
  });

  it('warns exactly 30 days before removing', () => {
    const found = limits(now);
    expect(found.warnSeenBefore.getTime() - found.removeSeenBefore.getTime()).toBe(
      removalDate(now).getTime() - now.getTime(),
    );
    expect(removalDate(now)).toEqual(new Date('2030-03-02T12:00:00Z'));
  });
});
