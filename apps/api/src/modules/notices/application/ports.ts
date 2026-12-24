import type { Kind, Notice, Phone, Push, Settings } from '../domain/notice';

export const PHONES = Symbol('Phones');
/** Taken until `lease`: whoever changes it meanwhile gives it another time. */
export type Taken = Notice & { lease: Date };

export const NOTICE_STORE = Symbol('NoticeStore');
export const SENDERS = Symbol('Senders');

/** The phones that get someone's notices. */
export interface Phones {
  /** From now on that phone is this session's, and nobody else's. */
  register(sessionId: string, phone: Phone): Promise<void>;
  forget(sessionId: string): Promise<void>;
  /** Google or Apple say that it no longer exists. */
  forgetToken(token: string): Promise<void>;
  /** With a live session. */
  of(person: string, now: Date): Promise<Phone[]>;
}

/** `gone`: that phone no longer takes notices. `refused`: this one will never be taken, whatever we do. */
export type Outcome = 'sent' | 'gone' | 'refused';

/** Google or Apple. It throws if they do not answer or ask to try later. */
export interface Sender {
  send(token: string, push: Push): Promise<Outcome>;
  /** Takes away one that was already shown, without a sound. */
  withdraw(token: string, tag: string): Promise<Outcome>;
}

/** Only those the server has the credentials of. */
export type Senders = Partial<Record<Phone['platform'], Sender>>;

/** What to do next with one whose time had come: it was told, there is nothing left to say, or again at that time. */
export type Next = 'told' | 'over' | { again: Date; failed: boolean };

export interface NoticeStore {
  settings(person: string): Promise<Settings>;
  saveSettings(person: string, settings: Settings): Promise<void>;
  /**
   * Takes those whose time has come, each for a single copy of the API, and for a minute: if it stops halfway, another
   * takes them after that. The ones that have expired are gone.
   */
  take(now: Date, limit: number): Promise<Taken[]>;
  /** Nothing if it was left again meanwhile: that one is still to be told. */
  settle(taken: Taken, next: Next): Promise<void>;
  /** The person has seen them: of which they had been told. */
  seen(
    person: string,
    kinds: Kind[],
    abouts: string[],
  ): Promise<Pick<Notice, 'kind' | 'about' | 'expiresAt'>[]>;
  /** Coincidences still to be told, of whom with whom. */
  coincidences(now: Date): Promise<{ id: string; pair: [string, string] }[]>;
  /** They are still together: their notices wait until then, and as long as the coincidence lasts. */
  hold(ids: string[], until: Date): Promise<void>;
  /** False if they were told of one after `since`. Otherwise, this is the one that counts. */
  tellCoincidence(person: string, now: Date, since: Date): Promise<boolean>;
  /** The one that counted was not sent after all. */
  coincidenceNotTold(person: string): Promise<void>;
  /** The others that were waiting, already apart, are told with it. */
  coincidencesTold(person: string, now: Date): Promise<void>;
  /** Asked for, and nothing sent yet. */
  stillHasToProveAge(person: string, now: Date): Promise<boolean>;
  /** Not hidden nor suspended. */
  inGoodStanding(person: string): Promise<boolean>;
}
