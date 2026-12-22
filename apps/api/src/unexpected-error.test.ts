import { describe, expect, it } from 'vitest';
import { withoutData } from './unexpected-error';

describe('what is printed of an unexpected error', () => {
  it('says what and where, without any message', () => {
    const cause = Object.assign(new Error('Key (email)=(pepa@example.com)'), { code: '23505' });
    const text = withoutData(
      new Error('Failed query\nparams: pepa@example.com\n    at x', { cause }),
    );
    expect(text).toContain('23505');
    expect(text).toContain('unexpected-error.test.ts');
    expect(text).not.toContain('pepa');
    expect(text).not.toContain('Failed query');
  });

  it('does not print what was thrown if it is not an error', () => {
    expect(withoutData('pepa@example.com')).toBe('string');
  });
});
