import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import type { Database } from '../../../db/database';
import { DATABASE } from '../../../db/database.module';
import { coincidence } from '../../../db/schema';
import type { CoincidenceStore } from '../application/ports';

@Injectable()
export class DrizzleCoincidenceStore implements CoincidenceStore {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async renew(userId: string, others: string[], expiresAt: Date): Promise<void> {
    const pairs = others
      .map((other) => (userId < other ? [userId, other] : [other, userId]) as [string, string])
      // Always in the same order: two requests that renew the same pairs at once must not wait for each other.
      .sort(([a, b], [c, d]) => (a === c ? (b < d ? -1 : 1) : a < c ? -1 : 1))
      .map(([personA, personB]) => ({ personA, personB, expiresAt }));
    await this.db
      .insert(coincidence)
      .values(pairs)
      .onConflictDoUpdate({
        target: [coincidence.personA, coincidence.personB],
        set: { expiresAt: sql`greatest(${coincidence.expiresAt}, excluded.expires_at)` },
      });
  }
}
