import type { Gender, Me } from '../domain/me';
import type { ProfilePatch } from '../domain/preference';

export const PROFILE_STORE = Symbol('ProfileStore');

export interface ProfileStore {
  read(userId: string): Promise<Me>;
  /** False when a date was already saved: it cannot be changed. */
  saveBirthDate(userId: string, birthDate: string): Promise<boolean>;
  saveProfile(userId: string, patch: ProfilePatch): Promise<void>;
  /** With no `seeks`, the consent goes with them. */
  saveSeeks(
    userId: string,
    answer: { seeks: Gender[]; consentAt: Date; version: string } | null,
  ): Promise<void>;
  saveAgeRange(userId: string, range: { min: number; max: number }): Promise<void>;
  /** Remembers the first time the account was complete; such an account is never removed as abandoned. */
  markCompleted(userId: string, at: Date): Promise<void>;
  /** Removes the account and refuses its ways in until `until`. */
  refuseUnderage(userId: string, until: Date): Promise<void>;
}
