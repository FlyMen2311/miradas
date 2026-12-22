import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import type { Database } from '../../../db/database';
import { DATABASE } from '../../../db/database.module';
import { photo, preference, profile } from '../../../db/schema';
import { isComplete } from '../../profile/domain/completion';
import type { People } from '../application/ports';

@Injectable()
export class DrizzlePeople implements People {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async isComplete(userId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ profile, preference, photo: photo.userId })
      .from(profile)
      .innerJoin(preference, eq(preference.userId, profile.userId))
      .innerJoin(photo, eq(photo.userId, profile.userId))
      .where(eq(profile.userId, userId));
    if (!row) return false;
    return isComplete({
      name: row.profile.name ?? undefined,
      birthDate: row.profile.birthDate ?? undefined,
      gender: row.profile.gender ?? undefined,
      seeks: row.preference.seeks ?? undefined,
      ageMin: row.preference.ageMin ?? undefined,
      ageMax: row.preference.ageMax ?? undefined,
      secondChance: row.profile.secondChance,
      hasPhoto: true,
    });
  }
}
