import { describe, expect, it } from 'vitest';
import { hiddenContent } from './hidden-content';

describe('hiddenContent', () => {
  it('shows no fade when everything fits', () => {
    expect(hiddenContent({ offset: 0, height: 600, content: 500 }, 28)).toEqual({
      above: 0,
      below: 0,
    });
  });

  it('fades only the foot at the start, and only the top at the end', () => {
    expect(hiddenContent({ offset: 0, height: 600, content: 900 }, 28)).toEqual({
      above: 0,
      below: 1,
    });
    expect(hiddenContent({ offset: 300, height: 600, content: 900 }, 28)).toEqual({
      above: 1,
      below: 0,
    });
  });

  it('comes in little by little', () => {
    expect(hiddenContent({ offset: 14, height: 600, content: 900 }, 28).above).toBe(0.5);
  });

  it('ignores the bounce past either end', () => {
    expect(hiddenContent({ offset: -40, height: 600, content: 900 }, 28).above).toBe(0);
    expect(hiddenContent({ offset: 340, height: 600, content: 900 }, 28).below).toBe(0);
  });

  it('waits until both sizes are known', () => {
    expect(hiddenContent({ offset: 0, height: 0, content: 900 }, 28)).toEqual({
      above: 0,
      below: 0,
    });
  });
});
