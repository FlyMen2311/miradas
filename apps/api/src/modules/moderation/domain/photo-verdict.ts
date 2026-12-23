export type PhotoProblem = 'nudity' | 'violence' | 'no_face';

/** What the models saw, from 0 to 1 (research D1). */
export type PhotoScores = { face: number; nudity: number; violence: number };

export type PhotoVerdict =
  { result: 'published' } | { result: 'rejected' | 'review'; reason: PhotoProblem };

/** To be adjusted with the measure of SC-006, `scripts/measure-filter.ts`. */
const LIMITS = {
  nudity: { doubt: 0.2, sure: 0.9 },
  violence: { doubt: 0.3, sure: 0.95 },
  face: { none: 0.3, clear: 0.7 },
};

/** Sure on one side or the other; whatever is in between waits for a person (research D2). */
export function verdictOf({ face, nudity, violence }: PhotoScores): PhotoVerdict {
  // A score that is not a number compares as false with everything: it would be published.
  if (![face, nudity, violence].every((score) => score >= 0 && score <= 1)) {
    throw new Error('The scores of the photo make no sense');
  }
  if (nudity >= LIMITS.nudity.sure) return { result: 'rejected', reason: 'nudity' };
  if (violence >= LIMITS.violence.sure) return { result: 'rejected', reason: 'violence' };
  // Doubtful for something worse than having no face: someone looks at it.
  if (nudity >= LIMITS.nudity.doubt) return { result: 'review', reason: 'nudity' };
  if (violence >= LIMITS.violence.doubt) return { result: 'review', reason: 'violence' };
  if (face < LIMITS.face.none) return { result: 'rejected', reason: 'no_face' };
  if (face < LIMITS.face.clear) return { result: 'review', reason: 'no_face' };
  return { result: 'published' };
}
