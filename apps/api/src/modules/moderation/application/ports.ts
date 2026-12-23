import type { MeasureKind, Restriction, Rule } from '../domain/measures';

export const RESTRICTED = Symbol('Restricted');

export interface Restricted {
  /** Those of the last minute: more than once each, so that a failure in one round is made up for in the next. */
  recent(): Promise<{ person: string; kind: Restriction['kind'] }[]>;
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
