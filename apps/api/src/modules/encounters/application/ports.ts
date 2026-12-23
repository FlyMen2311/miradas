import type { Person } from '../domain/can-meet';
import type { When } from '../domain/look';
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
  visibleAmong(ids: string[]): Promise<Set<string>>;
  /** Of each pair, whether they have been seen in the same place in the last minutes. */
  togetherNow(pairs: [string, string][]): Promise<boolean[]>;
  /** Forgets the positions of those who have not sent one since then. */
  forgetSilent(before: Date): Promise<void>;
}

export const PEOPLE = Symbol('People');

export interface People {
  /** Those that exist, in any order. */
  read(ids: string[]): Promise<Person[]>;
  /** Which of the others have a block with that person, whoever made it. */
  blockedWith(userId: string, others: string[]): Promise<Set<string>>;
  /** Which of the others undid their contact with that person, or the other way round, less than 30 days ago. */
  apartFrom(userId: string, others: string[], now: Date): Promise<Set<string>>;
  photoKey(id: string): Promise<string | null>;
}

export const COINCIDENCE_STORE = Symbol('CoincidenceStore');

/** A coincidence as one of the two sees it: its own identifier, which is random, and who the other is. */
export type Met = {
  id: string;
  person: string;
  dismissed: boolean;
  /** Whoever asks has looked at them in the last 30 days. */
  looked: boolean;
  /** Whoever asks has marked them. Of the other's marks, nothing. */
  marked: boolean;
  /** They have looked at each other: they are in «Miradas», no longer here. */
  mutual: boolean;
};

export interface CoincidenceStore {
  /**
   * One for each pair, however many times they meet and whoever is named first. If they had marked each other and had been
   * apart, it is also noted that they have to be told (spec 006).
   */
  /** Only of those `stillVisible`, asked while nobody of them can be forgotten: one who disappears stays out. */
  renew(
    userId: string,
    others: string[],
    now: Date,
    stillVisible: (ids: string[]) => Promise<Set<string>>,
  ): Promise<void>;
  /** In force, not dismissed and not mutual, by identifier, so that the order says nothing of when. */
  list(userId: string, now: Date, limit: number, after?: string): Promise<Met[]>;
  /** In force, dismissed or not. */
  find(userId: string, id: string, now: Date): Promise<Met | null>;
  dismiss(userId: string, person: string, until: Date): Promise<void>;
  undoDismissal(userId: string, person: string): Promise<void>;
  /** All of that person's, for both sides. */
  forget(userId: string): Promise<void>;
  forgetExpired(now: Date): Promise<void>;
}

export const LOOK_STORE = Symbol('LookStore');

/** A look, or two who have looked at each other: a random identifier, and who the other one is. */
export type Seen = { id: string; person: string };
/** `again`: they had marked each other and met again. */
export type Mutual = Seen & { new: boolean; again: boolean };
export type Waiting = { id: string; sender: string; recipient: string; sentAt: Date };

/**
 * Looks (specs/004-miradas/data-model.md). Everything that changes something between two people waits for the other
 * changes between them, so that two at once give a single result.
 */
export interface LookStore {
  /** What the person can answer. By identifier, as «Cerca», so that the order says nothing of when. */
  received(userId: string, now: Date, limit: number, after?: string): Promise<Seen[]>;
  /** The same for four days whatever happens with them. */
  sent(userId: string, now: Date, limit: number, after?: string): Promise<Seen[]>;
  mutual(userId: string, limit: number, after?: string): Promise<Mutual[]>;
  /** Those with messages that the person has not read (spec 005). */
  unread(userId: string, limit: number): Promise<Seen[]>;
  findReceived(userId: string, id: string, now: Date, evenPassed?: boolean): Promise<Seen | null>;
  findSent(userId: string, id: string, now: Date): Promise<Seen | null>;
  findMutual(userId: string, id: string): Promise<Mutual | null>;
  /** When each look of the last 24 hours was spent. */
  spent(userId: string, now: Date): Promise<Date[]>;
  /** Nothing is spent if they had already been looked at. `gone` if the coincidence is no longer in force. */
  send(
    userId: string,
    coincidence: Seen,
    when: When,
    now: Date,
  ): Promise<'sent' | 'none left' | 'gone'>;
  /** Null if it can no longer be answered. The same answer if it was already accepted. */
  accept(userId: string, id: string, now: Date): Promise<Mutual | null>;
  /** Also takes the person out of «Cerca» until then. */
  pass(userId: string, look: Seen, until: Date, now: Date): Promise<void>;
  undoPass(userId: string, look: Seen, now: Date): Promise<void>;
  /** Whoever is taken out of «Cerca» no longer reaches that person, unless that person has looked at them. */
  dismissed(userId: string, person: string, now: Date): Promise<void>;
  undoDismissed(userId: string, person: string): Promise<void>;
  /** «Desaparecer de Cerca»: all of that person's that are pending. */
  withdraw(userId: string): Promise<void>;
  see(userId: string, id: string): Promise<void>;
  /** Those that will arrive once apart and still can wait longer. */
  waiting(now: Date): Promise<Waiting[]>;
  /** Not the ones that have arrived meanwhile. */
  hold(looks: { id: string; until: Date }[], now: Date): Promise<void>;
  /** Pairs whose two looks have arrived. */
  crossed(now: Date): Promise<[string, string][]>;
  meet(pair: [string, string], now: Date): Promise<void>;
  forgetExpired(now: Date): Promise<void>;
}

export const MARK_STORE = Symbol('MarkStore');

export type Mark = Seen & { expiresAt: Date };
export type Reunion = { pair: [string, string]; latestAt: Date };

/** Secret marks, and those who have met again and are still to be told (specs/006-segunda-oportunidad/data-model.md). */
export interface MarkStore {
  /** `off` if that person has not turned the second chance on. The same if they were already marked. */
  mark(userId: string, person: string, now: Date): Promise<'marked' | 'off' | 'too many'>;
  unmark(userId: string, person: string): Promise<void>;
  /** The one that ends first, first. */
  list(userId: string, now: Date): Promise<Mark[]>;
  remove(userId: string, id: string): Promise<void>;
  /** Of those not told yet, the ones that can still wait longer. */
  waiting(now: Date): Promise<Reunion[]>;
  hold(reunions: { pair: [string, string]; until: Date }[], now: Date): Promise<void>;
  due(now: Date): Promise<[string, string][]>;
  /** Both at once: from here on they are like two who have looked at each other. */
  tell(pair: [string, string], now: Date): Promise<void>;
  drop(pair: [string, string]): Promise<void>;
  forgetExpired(now: Date): Promise<void>;
}
