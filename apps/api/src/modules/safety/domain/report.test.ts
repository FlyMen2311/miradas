import { describe, expect, it } from 'vitest';
import { parseReport } from './report';

describe('a report', () => {
  it('has a reason and, if wanted, a text', () => {
    expect(parseReport({ ticket: 't', reason: 'photo' })).toEqual({ ticket: 't', reason: 'photo' });
    expect(parseReport({ ticket: 't', reason: 'other', text: '  Me sigue. ' })).toEqual({
      ticket: 't',
      reason: 'other',
      text: 'Me sigue.',
    });
    expect(parseReport({ ticket: 't', reason: 'other', text: '  ' })).toEqual({
      ticket: 't',
      reason: 'other',
    });
    expect(parseReport({ ticket: 't', reason: 'other', text: 'a'.repeat(500) })).not.toBeNull();
  });

  it.each([
    null,
    {},
    { ticket: 't' },
    { ticket: 't', reason: 'boring' },
    { ticket: 1, reason: 'photo' },
    { ticket: 'a'.repeat(501), reason: 'photo' },
    { ticket: 't', reason: 'photo', text: 'a'.repeat(501) },
    { ticket: 't', reason: 'photo', text: 5 },
    { ticket: 't', reason: 'photo', text: 'nul \0' },
    { ticket: 't', reason: 'photo', reported: 'someone' },
  ])('is refused: %j', (body) => {
    expect(parseReport(body)).toBeNull();
  });
});
