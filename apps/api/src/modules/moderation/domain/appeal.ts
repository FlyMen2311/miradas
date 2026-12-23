import { appealEnds } from './measures';

export type AppealState = 'possible' | 'waiting' | 'accepted' | 'rejected' | 'too_late';

/** `accepted` is null while nobody has answered; `appeal`, if there is none (FR-015). */
export function appealState(
  decidedAt: Date,
  appeal: { accepted: boolean | null } | null,
  now: Date,
): AppealState {
  if (!appeal) return now <= appealEnds(decidedAt) ? 'possible' : 'too_late';
  if (appeal.accepted === null) return 'waiting';
  return appeal.accepted ? 'accepted' : 'rejected';
}
