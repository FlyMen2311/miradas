export const ACCOUNT_STORE = Symbol('AccountStore');

/** The accounts and all that is kept about them, except the images. */
export interface AccountStore {
  idByEmail(email: string): Promise<string | null>;
  /** Replaces the code to delete the account of that address, if there was one. */
  saveCode(email: string, code: string, expiresAt: Date): Promise<void>;
  /** Whether the code is the right one. A right one stops being valid, and so does any after five wrong ones. */
  useCode(email: string, code: string, now: Date): Promise<boolean>;
  /** Removes the account with all its rows; what its photo was called stays queued for removal. */
  remove(userId: string): Promise<{ objectKey: string | null; revocation: string | null }>;

  /** Replaces what was kept for that person. */
  saveAppleToken(userId: string, refreshToken: string): Promise<void>;
  /** Permissions of accounts that no longer exist, as they are queued: encrypted. */
  queuedRevocations(): Promise<string[]>;
  /** The token of a queued one. Throws if it cannot be read. */
  readRevocation(queued: string): string;
  unqueueRevocation(queued: string): Promise<void>;

  removeUnfinished(startedBefore: Date): Promise<void>;
  /** Those last seen before then and not warned since. */
  toWarn(seenBefore: Date): Promise<{ userId: string; email: string }[]>;
  markWarned(userId: string, at: Date): Promise<void>;
  removeInactive(seenBefore: Date, warnedBefore: Date): Promise<void>;
  forgetBlocks(expiredBefore: Date): Promise<void>;
  forgetCodes(expiredBefore: Date): Promise<void>;
  forgetCounters(startedBefore: Date): Promise<void>;
  queuedObjects(notedBefore: Date): Promise<string[]>;
  unqueueObject(key: string): Promise<void>;

  /** Runs the work, unless another copy of the API is running it now. */
  alone(work: () => Promise<void>): Promise<void>;
}

export interface AccountMailer {
  sendDeletionCode(to: string, code: string): Promise<void>;
  sendInactivityWarning(to: string, removal: Date): Promise<void>;
}

export const APPLE = Symbol('Apple');

/** Apple's side of «Sign in with Apple»; absent from a server without its keys. */
export interface Apple {
  /** Changes the code that the phone got for a lasting token, or null if Apple does not take it. */
  exchange(code: string): Promise<string | null>;
  revoke(refreshToken: string): Promise<void>;
}
