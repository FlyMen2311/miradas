import { describe, expect, it, vi } from 'vitest';
import { markedAs, markThem } from './marks-state';

describe('the answer to a mark', () => {
  it.each([
    [204, undefined, 'marked'],
    [404, 'NOT_FOUND', 'gone'],
    [409, 'SECOND_CHANCE_OFF', 'off'],
    [409, 'TOO_MANY_MARKS', 'full'],
    [409, undefined, 'failed'],
    [500, undefined, 'failed'],
    [undefined, undefined, 'failed'],
  ])('%s %s is %s', (status, code, expected) => {
    expect(markedAs(status, code)).toBe(expected);
  });
});

describe('marking', () => {
  it('turns the second chance on first, only if it is off', async () => {
    const steps: string[] = [];
    const activate = async () => steps.push('on') > 0;
    const mark = async () => {
      steps.push('mark');
      return 'marked' as const;
    };
    expect(await markThem(false, activate, mark)).toBe('marked');
    expect(steps).toEqual(['on', 'mark']);
    expect(await markThem(true, activate, mark)).toBe('marked');
    expect(steps).toEqual(['on', 'mark', 'mark']);
  });

  it('marks nobody if it could not be turned on', async () => {
    const mark = vi.fn(async () => 'marked' as const);
    expect(await markThem(false, async () => false, mark)).toBe('failed');
    expect(mark).not.toHaveBeenCalled();
  });
});
