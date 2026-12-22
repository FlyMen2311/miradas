import { checkBirthDate } from '../domain/age';
import type { Me } from '../domain/me';
import type { ProfileStore } from './profile-store';

export type SetBirthDateResult =
  { saved: Me } | { refused: 'invalid' | 'underage' | 'already-set' };

/** The first answer of sign-up (FR-002): someone under 18 leaves before anything else about them is asked. */
export class SetBirthDate {
  constructor(
    private readonly store: ProfileStore,
    private readonly clock: () => Date,
  ) {}

  async execute(userId: string, birthDate: string): Promise<SetBirthDateResult> {
    const now = this.clock();
    const check = checkBirthDate(birthDate, now);
    if (check === 'invalid') return { refused: 'invalid' };
    // Once a date is saved it is not judged again: a later request cannot change it or remove the account.
    if ((await this.store.read(userId)).birthDate) return { refused: 'already-set' };
    if (check === 'underage') {
      const until = new Date(now);
      until.setUTCFullYear(until.getUTCFullYear() + 1);
      await this.store.refuseUnderage(userId, until);
      return { refused: 'underage' };
    }
    if (!(await this.store.saveBirthDate(userId, birthDate))) return { refused: 'already-set' };
    return { saved: await this.store.read(userId) };
  }
}
