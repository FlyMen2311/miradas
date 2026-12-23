import type { MeasureKind, Restriction, Rule } from '../domain/measures';
import type { PhotoProblem, PhotoScores, PhotoVerdict } from '../domain/photo-verdict';
import type { Case, OpenReport } from '../domain/reports';

export type KeptMessage = { reported: boolean; text: string; sentAt: string };

export const RESTRICTED = Symbol('Restricted');

export interface Restricted {
  /** Those of the last minute: more than once each, so that a failure in one round is made up for in the next. */
  recent(): Promise<{ person: string; kind: Restriction['kind'] }[]>;
  /** Suspensions whose time is up: gone, or out of sight if there is something still to settle. */
  end(): Promise<void>;
}

export const STANDING_STORE = Symbol('StandingStore');

export type OwnMeasure = {
  id: string;
  kind: MeasureKind;
  rule: Rule;
  note: string;
  automatic: boolean;
  createdAt: Date;
  seen: boolean;
  /** Null if it was not appealed; `accepted`, null while nobody has answered. */
  appeal: { accepted: boolean | null; answer: string | null } | null;
};

export type OwnStanding = {
  restriction: Restriction | null;
  ageCheck: { state: 'asked' | 'sent'; expiresAt: Date } | null;
  measures: OwnMeasure[];
  reportAnswers: { acted: number; dismissed: number };
  rulesVersion: number | null;
  moderates: boolean;
};

/** Only what is about the person who asks. */
export interface StandingStore {
  read(userId: string, now: Date): Promise<OwnStanding>;
  /** False if it is not theirs. */
  seeMeasure(userId: string, id: string, now: Date): Promise<boolean>;
  seeReportAnswers(userId: string): Promise<void>;
  acceptRules(userId: string, version: number, now: Date): Promise<void>;
}

export const APPEALS = Symbol('Appeals');

export type WaitingAppeal = { id: string; createdAt: Date };

export type AppealFile = Pick<OwnMeasure, 'kind' | 'rule' | 'note' | 'automatic' | 'createdAt'> & {
  text: string;
  appealedAt: Date;
  /** What it was decided on. */
  reports: ReadReport[];
};

export type AppealResult = 'done' | 'NOT_FOUND' | 'ALREADY_APPEALED' | 'TOO_LATE';

/** Nobody who took part in the reports, nor the person of the measure, finds here their appeal. */
export interface Appeals {
  /** One for each measure of one's own. */
  make(userId: string, measure: string, text: string, now: Date): Promise<AppealResult>;
  waiting(moderator: string): Promise<WaitingAppeal[]>;
  read(moderator: string, measure: string): Promise<AppealFile | null>;
  /** False if someone answered before. Accepting takes away the measure and what it did. */
  answer(
    moderator: string,
    measure: string,
    answer: { accepted: boolean; text: string },
    now: Date,
  ): Promise<boolean>;
}

export const MODERATORS = Symbol('Moderators');

export interface Moderators {
  /** The secret of their second step, or null if they do not moderate. */
  secret(person: string): Promise<string | null>;
  /** False if that period, or a later one, was already used: a code is good once. */
  spend(person: string, period: number): Promise<boolean>;
  openSession(person: string, session: string, expiresAt: Date): Promise<void>;
  /** Whose session it is, while it lasts and they still moderate. */
  whose(session: string, now: Date): Promise<string | null>;
  closeSession(session: string): Promise<void>;
}

export const ENTRY_CODES = Symbol('EntryCodes');

export interface EntryCodes {
  keep(code: string, person: string, milliseconds: number): Promise<void>;
  /** Whose it is, only the first time. */
  take(code: string): Promise<string | null>;
}

export const CASES = Symbol('Cases');

/** All the open reports about one person. `id` is that of the oldest: an address must not carry anything of theirs. */
export type OpenCase = Case & { id: string };

export type ReadReport = OpenReport & { text: string | null; messages: KeptMessage[] | null };

export type CaseFile = {
  reports: ReadReport[];
  /** Null if the account is gone. */
  person: { name: string | null; birthDate: string | null; hasPhoto: boolean } | null;
  hidden: boolean;
  provedAge: boolean;
  measures: Pick<OwnMeasure, 'kind' | 'rule' | 'note' | 'createdAt'>[];
};

export type Decision = {
  /** Those that were on the page: one that came later stays open. */
  reports: string[];
  /** Null dismisses them. */
  measure: { kind: MeasureKind; rule: Rule; note: string } | null;
  /** What is kept for the authorities, already sealed: the photo goes with it. */
  evidence?: string;
};

export type DecisionResult = 'done' | 'ALREADY_DECIDED' | 'NOT_POSSIBLE';

/** Nobody finds here a case in which they take part, as the one reported or as one of those who report. */
export interface Cases {
  open(moderator: string): Promise<OpenCase[]>;
  /** Notes down that it was opened. */
  read(moderator: string, id: string): Promise<CaseFile | null>;
  photoKey(moderator: string, id: string): Promise<string | null>;
  decide(moderator: string, decision: Decision, now: Date): Promise<DecisionResult>;
}

export const REVIEW_NOTICES = Symbol('ReviewNotices');

export interface ReviewNotices {
  /**
   * Those who moderate and what they have not been told, marked as told if `tell` ends well. In turns, so that two
   * copies of the API do not tell the same.
   */
  pending(now: Date, tell: (to: string[], late: boolean) => Promise<void>): Promise<void>;
}

/** Closed with a key that is not in the database nor in the store. */
export interface Seal {
  close(text: string): string;
  /** Throws if it was changed. */
  open(sealed: string): string;
}

export const AGE_CHECKS = Symbol('AgeChecks');

export type AgeFile = {
  documentKey: string;
  selfieKey: string;
  birthDate: string | null;
};

export type AgeVerdict = 'adult' | 'minor' | 'again';

/** Not one's own, nor that of someone one has reported. */
export interface AgeChecks {
  isAsked(userId: string): Promise<boolean>;
  queue(keys: string[]): Promise<void>;
  /** False if it was decided meanwhile. */
  save(
    userId: string,
    keys: { document: string; selfie: string },
    expiresAt: Date,
  ): Promise<boolean>;
  waiting(moderator: string): Promise<{ id: string; sentAt: Date }[]>;
  read(moderator: string, measure: string): Promise<AgeFile | null>;
  /** Of age, back to normal; a minor leaves as in spec 002; again, it is asked for once more. */
  decide(
    moderator: string,
    measure: string,
    documentKey: string,
    verdict: AgeVerdict,
    now: Date,
    expiresAt: Date,
  ): Promise<boolean>;
}

export const EVIDENCE = Symbol('Evidence');

/** What has to reach the authorities (research D9). Its content is only read with a command on the server. */
export interface EvidenceStore {
  /** All that is known of the person and what was reported; null if it is not a case one can decide on. */
  collect(
    moderator: string,
    id: string,
  ): Promise<{
    reports: string[];
    content: Record<string, unknown>;
    photoKey: string | null;
  } | null>;
  pending(): Promise<{ id: string; createdAt: Date }[]>;
  /** False if it was already told. */
  told(id: string, reference: string, now: Date): Promise<boolean>;
}

export const LEFTOVERS = Symbol('Leftovers');

export interface Leftovers {
  /** Whoever did not prove their age in time leaves as in spec 002. */
  removeUnproved(now: Date): Promise<void>;
  /** What was sent and nobody looked at in time is erased, and asked for again: it is not the person's fault. */
  askAgain(now: Date, expiresAt: Date): Promise<void>;
  forget(now: Date): Promise<void>;
}

export const PHOTO_CHECKER = Symbol('PhotoChecker');

/** Looks at a photo without sending it anywhere (FR-013). Throws if it cannot: the photo waits. */
export interface PhotoChecker {
  check(jpeg: Buffer): Promise<PhotoScores>;
}

export const CANDIDATE_PHOTOS = Symbol('CandidatePhotos');

export type AskResult = 'done' | 'NOT_REJECTED' | 'ALREADY_REVIEWED';
export type WaitingPhoto = { id: string; key: string; reason: PhotoProblem; reviewAt: Date };

/** Photos only their owner sees. By `id`, new with each photo: what is decided on one never falls on the next. */
export interface CandidatePhotos {
  /** The oldest first. */
  unchecked(): Promise<{ id: string; key: string }[]>;
  /** The key of the photo it takes the place of, if it was published. */
  settle(id: string, verdict: PhotoVerdict, now: Date): Promise<string | null>;
  ask(userId: string, now: Date): Promise<AskResult>;
  /** Not one's own, nor that of someone one has reported. */
  waiting(moderator: string): Promise<WaitingPhoto[]>;
  read(moderator: string, id: string): Promise<WaitingPhoto | null>;
  decide(moderator: string, id: string, verdict: PhotoVerdict, now: Date): Promise<boolean>;
  /** Suspends for good, removes both photos and keeps what `sealed` makes of the person, all at once. */
  keep(
    moderator: string,
    id: string,
    sealed: (person: Record<string, unknown>) => string,
    now: Date,
  ): Promise<boolean>;
}
