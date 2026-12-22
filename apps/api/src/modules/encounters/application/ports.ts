import type { Person } from '../domain/can-meet';
import type { Last, Verdict } from '../domain/position';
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
  arrive(
    userId: string,
    visibilityId: string,
    now: Date,
  ): Promise<{ last: Last | null } | 'ended' | 'too soon'>;
  /**
   * Keeps the position according to what was judged of it, and tells with whom a stay has just been completed. Those
   * stays start again. Nothing if the turn ended meanwhile.
   */
  place(userId: string, position: Position, verdict: Verdict, now: Date): Promise<string[]>;
  /** Forgets the positions of those who have not sent one since then. */
  visibleAmong(ids: string[]): Promise<Set<string>>;
  forgetSilent(before: Date): Promise<void>;
}

export const PEOPLE = Symbol('People');

export interface People {
  /** Those that exist, in any order. */
  read(ids: string[]): Promise<Person[]>;
  /** Which of the others have a block with that person, whoever made it. */
  blockedWith(userId: string, others: string[]): Promise<Set<string>>;
  photoKey(id: string): Promise<string | null>;
}

export const COINCIDENCE_STORE = Symbol('CoincidenceStore');

/** A coincidence as one of the two sees it: its own identifier, which is random, and who the other is. */
export type Met = { id: string; person: string; dismissed: boolean };

export interface CoincidenceStore {
  /** One for each pair, however many times they meet and whoever is named first. */
  /** Only of those `stillVisible`, asked while nobody of them can be forgotten: one who disappears stays out. */
  renew(
    userId: string,
    others: string[],
    expiresAt: Date,
    stillVisible: (ids: string[]) => Promise<Set<string>>,
  ): Promise<void>;
  /** In force and not dismissed, by identifier, so that the order says nothing of when. */
  list(userId: string, now: Date, limit: number, after?: string): Promise<Met[]>;
  /** In force, dismissed or not. */
  find(userId: string, id: string, now: Date): Promise<Met | null>;
  dismiss(userId: string, person: string, until: Date): Promise<void>;
  undoDismissal(userId: string, person: string): Promise<void>;
  /** All of that person's, for both sides. */
  forget(userId: string): Promise<void>;
  forgetExpired(now: Date): Promise<void>;
}
