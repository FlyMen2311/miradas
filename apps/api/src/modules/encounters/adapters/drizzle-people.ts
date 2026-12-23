import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gt, inArray, isNull, or, sql } from 'drizzle-orm';
import { CONFIG, type Config } from '../../../config/env';
import type { Database } from '../../../db/database';
import { DATABASE } from '../../../db/database.module';
import { apart, block, photo, preference, profile, user } from '../../../db/schema';
import { fingerprint } from '../../identity/fingerprint';
import { restricted } from '../../identity/standing';
import { isComplete } from '../../profile/domain/completion';
import type { People } from '../application/ports';
import type { Person } from '../domain/can-meet';

@Injectable()
export class DrizzlePeople implements People {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  async read(ids: string[]): Promise<Person[]> {
    const rows = await this.db
      .select({ profile, preference, photo: photo.userId })
      .from(profile)
      .innerJoin(preference, eq(preference.userId, profile.userId))
      .leftJoin(photo, eq(photo.userId, profile.userId))
      .where(inArray(profile.userId, ids));
    const kept = await restricted(this.db, ids);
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
      const { userId: id } = row.profile;
      const person = { id, complete, name, birthDate, gender, seeks, ageMin, ageMax };
      return kept.has(id) ? { ...person, restricted: true } : person;
    });
  }

  async photoKey(id: string): Promise<string | null> {
    const [row] = await this.db
      .select({ key: photo.objectKey })
      .from(photo)
      .where(eq(photo.userId, id));
    return row?.key ?? null;
  }

  async apartFrom(userId: string, others: string[], now: Date): Promise<Set<string>> {
    const rows = await this.db
      .select({ a: apart.personA, b: apart.personB })
      .from(apart)
      .where(
        and(
          or(
            and(eq(apart.personA, userId), inArray(apart.personB, others)),
            and(eq(apart.personB, userId), inArray(apart.personA, others)),
          ),
          gt(apart.until, now),
        ),
      );
    return new Set(rows.map(({ a, b }) => (a === userId ? b : a)));
  }

  async blockedWith(userId: string, others: string[]): Promise<Set<string>> {
    // By address too: someone blocked who deleted the account and came back may not have been recovered yet (D10).
    const emails = await this.db
      .select({ id: user.id, email: user.email })
      .from(user)
      .where(inArray(user.id, [userId, ...others]));
    const byHash = new Map(
      emails.map(({ id, email }) => [fingerprint(this.config.IDENTITY_HASH_KEY, email), id]),
    );
    const rows = await this.db
      .select({ blocker: block.blocker, blocked: block.blocked, hash: block.blockedHash })
      .from(block)
      .where(
        and(
          or(
            eq(block.blocker, userId),
            and(eq(block.blocked, userId), inArray(block.blocker, others)),
            and(
              isNull(block.blocked),
              inArray(block.blockedHash, [...byHash.keys()]),
              inArray(block.blocker, others),
            ),
          ),
          or(isNull(block.expiresAt), gt(block.expiresAt, sql`now()`)),
        ),
      );
    return new Set(
      rows.flatMap(({ blocker, blocked, hash }) => {
        const other = blocked ?? byHash.get(hash);
        if (!other) return [];
        if (blocker === userId) return [other];
        return other === userId ? [blocker] : [];
      }),
    );
  }
}
