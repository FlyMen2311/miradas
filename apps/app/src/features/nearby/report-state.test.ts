import { expect, it } from 'vitest';
import { outcome, reportOf } from './report-state';

it('needs a reason, and sends the text only if there is any', () => {
  expect(reportOf('t', undefined, 'x')).toBeNull();
  expect(reportOf('t', 'photo', '  ')).toEqual({ ticket: 't', reason: 'photo' });
  expect(reportOf('t', 'other', ' Me sigue ')).toEqual({
    ticket: 't',
    reason: 'other',
    text: 'Me sigue',
  });
});

it('tells what can be tried again from what cannot', () => {
  expect(outcome(204)).toBe('done');
  expect(outcome(404)).toBe('gone');
  for (const status of [undefined, 401, 500, 503]) expect(outcome(status)).toBe('failed');
});
