import { apart, type Fix, isReliable } from './leaving';

/** Battery: a phone that stays where it is looks less often (FR-021, research D17). */
export const MOVING_MS = 30_000;
/** Not more: to meet someone, the position of each counts for 90 seconds. */
export const RESTING_MS = 60_000;
const STILL_MS = 5 * 60_000;

export type Pace = { every: number; from?: { fix: Fix; since: number } };

export const MOVING: Pace = { every: MOVING_MS };

export function pace(state: Pace, fix: Fix, now: number): Pace {
  if (!isReliable(fix)) return state;
  if (!state.from || apart(state.from.fix, fix) > 0) {
    return { every: MOVING_MS, from: { fix, since: now } };
  }
  const still = now - state.from.since >= STILL_MS;
  return { ...state, every: still ? RESTING_MS : MOVING_MS };
}
