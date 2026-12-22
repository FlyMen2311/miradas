import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray, or } from 'drizzle-orm';
import type { Database } from '../../../db/database';
import { DATABASE } from '../../../db/database.module';
import { block, photo, preference, profile } from '../../../db/schema';
import { isComplete } from '../../profile/domain/completion';
import type { People } from '../application/ports';
import type { Person } from '../domain/can-meet';

@Injectable()
export class DrizzlePeople implements People {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async read(ids: string[]): Promise<Person[]> {
    const rows = await this.db
      .select({ profile, preference, photo: photo.userId })
      .from(profile)
      .innerJoin(preference, eq(preference.userId, profile.userId))
      .leftJoin(photo, eq(photo.userId, profile.userId))
      .where(inArray(profile.userId, ids));
    return rows.map((row) => {
      const answers = {
        name: row.profile.name ?? undefined,
        birthDate: row.profile.birthDate ?? undefined,
        gender: row.profile.gender ?? undefined,
        seeks: row.preference.seeks ?? undefined,
        ageMin: row.preference.ageMin ?? undefined,
        ageMax: row.preference.ageMax ?? undefined,
        secondChance: row.profile.secondChance,
        hasPhoto: row.photo !== null,
      };
      const { name, birthDate, gender, seeks, ageMin, ageMax } = answers;
      const complete = isComplete(answers);
      return { id: row.profile.userId, complete, name, birthDate, gender, seeks, ageMin, ageMax };
    });
  }

  async photoKey(id: string): Promise<string | null> {
    const [row] = await this.db
      .select({ key: photo.objectKey })
      .from(photo)
      .where(eq(photo.userId, id));
    return row?.key ?? null;
  }

  async blockedWith(userId: string, others: string[]): Promise<Set<string>> {
    const rows = await this.db
      .select({ blocker: block.blocker, blocked: block.blocked })
      .from(block)
      .where(
        or(
          and(eq(block.blocker, userId), inArray(block.blocked, others)),
          and(eq(block.blocked, userId), inArray(block.blocker, others)),
        ),
      );
    return new Set(rows.flatMap(({ blocker, blocked }) => [blocker, blocked ?? blocker]));
  }
}
