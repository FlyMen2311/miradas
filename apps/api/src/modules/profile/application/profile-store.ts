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
  /** For its owner: the one others see or, without it, the one that is waiting. */
  photoKey(userId: string): Promise<string | null>;
  /** The one nobody else sees yet. */
  newPhotoKey(userId: string): Promise<string | null>;
  /** Notes an object before it is stored, so that it is removed if saving its row never happens. */
  queueObject(key: string): Promise<void>;
  /** Saves the row and takes its object off the queue, in one transaction. */
  /** To be checked: until then the previous one is still what others see (spec 007, FR-012). */
  savePhoto(
    userId: string,
    photo: { key: string; width: number; height: number; bytes: number },
  ): Promise<void>;
  unqueueObject(key: string): Promise<void>;
  /** Removes the account and refuses its ways in until `until`. */
  refuseUnderage(userId: string, until: Date): Promise<void>;
}
