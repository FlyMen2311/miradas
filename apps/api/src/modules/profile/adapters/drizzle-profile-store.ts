import { Inject, Injectable } from '@nestjs/common';
import { eq, isNull } from 'drizzle-orm';
import { CONFIG, type Config } from '../../../config/env';
import type { Database } from '../../../db/database';
import { DATABASE } from '../../../db/database.module';
import { profile } from '../../../db/schema';
import { removeAndBlock } from '../../identity/blocks';
import type { ProfileStore } from '../application/profile-store';
import type { Me } from '../domain/me';

@Injectable()
export class DrizzleProfileStore implements ProfileStore {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  async read(userId: string): Promise<Me> {
    const [row] = await this.db.select().from(profile).where(eq(profile.userId, userId));
    return {
      // Preferences and photo come with stories 3 and 4; until then no account is complete.
      complete: false,
      ...(row?.name ? { name: row.name } : {}),
      ...(row?.birthDate ? { birthDate: row.birthDate } : {}),
      ...(row?.gender ? { gender: row.gender } : {}),
      secondChance: row?.secondChance ?? false,
      hasPhoto: false,
    };
  }

  async saveBirthDate(userId: string, birthDate: string): Promise<boolean> {
    const saved = await this.db
      .insert(profile)
      .values({ userId, birthDate })
      .onConflictDoUpdate({
        target: profile.userId,
        set: { birthDate },
        setWhere: isNull(profile.birthDate),
      })
      .returning({ userId: profile.userId });
    return saved.length > 0;
  }

  async refuseUnderage(userId: string, until: Date): Promise<void> {
    await removeAndBlock(this.db, this.config.IDENTITY_HASH_KEY, userId, until);
  }
}
