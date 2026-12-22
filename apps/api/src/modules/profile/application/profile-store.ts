import type { Me } from '../domain/me';

export const PROFILE_STORE = Symbol('ProfileStore');

export interface ProfileStore {
  read(userId: string): Promise<Me>;
  /** False when a date was already saved: it cannot be changed. */
  saveBirthDate(userId: string, birthDate: string): Promise<boolean>;
  /** Removes the account and refuses its ways in until `until`. */
  refuseUnderage(userId: string, until: Date): Promise<void>;
}
