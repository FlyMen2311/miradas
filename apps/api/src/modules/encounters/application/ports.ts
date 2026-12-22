import type { Position, Visibility } from '../domain/visibility';

export const VISIBILITY_STORE = Symbol('VisibilityStore');

/** The store does not answer. Nobody can be seen meanwhile, so the person is told and nothing else happens. */
export class Unavailable extends Error {}

/**
 * Who is visible and where, for minutes and only in memory. Every method is atomic and throws `Unavailable` if the
 * store does not answer.
 */
export interface VisibilityStore {
  /** Replaces the turn before, with all its traces. */
  start(userId: string, visibility: Visibility): Promise<void>;
  read(userId: string): Promise<Visibility | null>;
  /** Forgets the turn and every position and stay of that person. */
  hide(userId: string): Promise<void>;
  /** Refused if that turn is over or another phone's, or if the last one came too recently. */
  place(userId: string, position: Position, now: Date): Promise<'placed' | 'ended' | 'too soon'>;
  /** Forgets the positions of those who have not sent one since then. */
  forgetSilent(before: Date): Promise<void>;
}

export const PEOPLE = Symbol('People');

export interface People {
  isComplete(userId: string): Promise<boolean>;
}
