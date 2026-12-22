import { describe, expect, it } from 'vitest';
import { parsePosition, parseStart } from './visibility';

describe('how long to be visible', () => {
  it.each([30, 60, 120])('takes %i minutes', (minutes) => {
    expect(parseStart({ minutes })).toBe(minutes);
  });

  it.each([0, 29, 45, 121, '30', null, undefined, Number.POSITIVE_INFINITY])(
    'refuses %s',
    (minutes) => {
      expect(parseStart({ minutes })).toBeNull();
    },
  );

  it.each([null, undefined, 30, [], { minutes: 30, forever: true }])('refuses %j', (body) => {
    expect(parseStart(body)).toBeNull();
  });
});

describe('a position', () => {
  const visibilityId = '6f0c8c4e-6d0e-4b9e-9d0e-3f0d6b1f7a11';
  const position = {
    visibilityId,
    latitude: 40.4,
    longitude: -3.7,
    accuracy: 12,
    simulated: false,
  };

  it('is taken as it comes', () => {
    expect(parsePosition(position)).toEqual(position);
  });

  it.each([
    { latitude: 90.1 },
    { latitude: Number.NaN },
    { latitude: '40' },
    { longitude: -180.5 },
    { accuracy: -1 },
    { accuracy: Number.POSITIVE_INFINITY },
    { simulated: 'no' },
    { visibilityId: 'x' },
    { visibilityId: undefined },
    { altitude: 600 },
  ])('is refused with %j', (wrong) => {
    expect(parsePosition({ ...position, ...wrong })).toBeNull();
  });
});
