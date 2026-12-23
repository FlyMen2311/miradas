import { describe, expect, it } from 'vitest';
import { verdictOf } from './photo-verdict';

const good = { face: 0.9, nudity: 0.01, violence: 0.01 };

describe('whether a photo is published', () => {
  it.each([
    [{}, { result: 'published' }],
    [{ face: 0.7 }, { result: 'published' }],
    [{ face: 0.69 }, { result: 'review', reason: 'no_face' }],
    [{ face: 0.29 }, { result: 'rejected', reason: 'no_face' }],
    [{ nudity: 0.2 }, { result: 'review', reason: 'nudity' }],
    [{ nudity: 0.9 }, { result: 'rejected', reason: 'nudity' }],
    [{ violence: 0.3 }, { result: 'review', reason: 'violence' }],
    [{ violence: 0.95 }, { result: 'rejected', reason: 'violence' }],
    // The worst is what is told, and doubt about it goes to a person even if there is no face.
    [
      { nudity: 1, violence: 1, face: 0 },
      { result: 'rejected', reason: 'nudity' },
    ],
    [
      { nudity: 0.5, face: 0 },
      { result: 'review', reason: 'nudity' },
    ],
  ])('with %o is %o', (scores, verdict) => {
    expect(verdictOf({ ...good, ...scores })).toEqual(verdict);
  });

  it.each([Number.NaN, -1, 2])('is not decided on a score of %s', (nudity) => {
    expect(() => verdictOf({ ...good, nudity })).toThrow();
  });
});
