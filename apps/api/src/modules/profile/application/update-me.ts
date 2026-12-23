import type { Hides } from '../../encounters/application/hides';
import { isNameAllowed } from '../../moderation/domain/words';
import type { Me } from '../domain/me';
import { CONSENT_VERSION, parseAgeRange, parseProfile, parseSeeks } from '../domain/preference';
import type { ProfileStore } from './profile-store';

export type UpdateMeResult =
  | { saved: Me }
  | {
      refused:
        | 'BIRTH_DATE_REQUIRED'
        | 'INVALID_PROFILE'
        | 'NAME_NOT_ALLOWED'
        | 'INVALID_SEEKS'
        | 'INVALID_AGE_RANGE';
    };

/** The answers after the birth date (FR-003), at sign-up and later from the profile. */
export class UpdateMe {
  constructor(
    private readonly store: ProfileStore,
    private readonly visible: Hides,
    private readonly clock: () => Date,
  ) {}

  async profile(userId: string, body: unknown): Promise<UpdateMeResult> {
    const patch = parseProfile(body);
    if (!patch) return { refused: 'INVALID_PROFILE' };
    if (patch.name && !isNameAllowed(patch.name)) return { refused: 'NAME_NOT_ALLOWED' };
    return this.save(userId, () => this.store.saveProfile(userId, patch));
  }

  async seeks(userId: string, body: unknown): Promise<UpdateMeResult> {
    const seeks = parseSeeks(body);
    if (!seeks) return { refused: 'INVALID_SEEKS' };
    const answer = { seeks, consentAt: this.clock(), version: CONSENT_VERSION };
    return this.save(userId, () => this.store.saveSeeks(userId, answer));
  }

  async ageRange(userId: string, body: unknown): Promise<UpdateMeResult> {
    const range = parseAgeRange(body);
    if (!range) return { refused: 'INVALID_AGE_RANGE' };
    return this.save(userId, () => this.store.saveAgeRange(userId, range));
  }

  /** Withdrawing the consent erases the answer it covered, and without it nobody can be visible. */
  async withdrawSeeks(userId: string): Promise<Me> {
    const before = await this.store.read(userId);
    if (before.seeks) await this.store.saveSeeks(userId, null);
    // If the position store does not answer, nobody meets anyone, and without the answer this person fits no one.
    await this.visible.hide(userId).catch(() => undefined);
    return this.store.read(userId);
  }

  private async save(userId: string, write: () => Promise<void>): Promise<UpdateMeResult> {
    // Someone under 18 leaves before anything else about them is stored.
    if (!(await this.store.read(userId)).birthDate) return { refused: 'BIRTH_DATE_REQUIRED' };
    await write();
    const me = await this.store.read(userId);
    if (me.complete) await this.store.markCompleted(userId, this.clock());
    return { saved: me };
  }
}
