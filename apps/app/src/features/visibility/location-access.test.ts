import { expect, it } from 'vitest';
import { judgeAccess } from './location-access';

const granted = { granted: true, canAskAgain: true };

it.each([
  ['ready', true, { ...granted, android: { accuracy: 'fine' } }],
  ['ready', true, { ...granted, ios: { accuracy: 'full' } }],
  ['approximate', true, { ...granted, android: { accuracy: 'coarse' } }],
  ['approximate', true, { ...granted, ios: { accuracy: 'reduced' } }],
  ['ask', true, { granted: false, canAskAgain: true }],
  ['denied', true, { granted: false, canAskAgain: false }],
  ['off', false, { ...granted, android: { accuracy: 'fine' } }],
  // What the person has to read first is why the app wants it.
  ['ask', false, { granted: false, canAskAgain: true }],
] as const)('is %s with the location on: %s and %j', (access, on, permission) => {
  expect(judgeAccess(permission, on)).toBe(access);
});
