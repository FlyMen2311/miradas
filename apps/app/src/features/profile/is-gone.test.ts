import { expect, it } from 'vitest';
import { isGone } from './is-gone';

it('takes the account as deleted only when the server says so', () => {
  expect(isGone(204)).toBe(true);
  expect(isGone(401)).toBe(true);
  for (const status of [200, 404, 500, 503, undefined]) expect(isGone(status)).toBe(false);
});
