import { Inject, Injectable } from '@nestjs/common';
import { and, eq, lte, sql } from 'drizzle-orm';
import { CONFIG, type Config } from '../../../config/env';
import type { Database } from '../../../db/database';
import { DATABASE } from '../../../db/database.module';
import { ageCheck, measure, moderationSession, photoCandidate, user } from '../../../db/schema';
import { blockWaysIn } from '../../identity/blocks';
import type { Leftovers } from '../application/ports';

@Injectable()
export class DrizzleLeftovers implements Leftovers {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  async removeUnproved(now: Date): Promise<void> {
    const late = and(eq(ageCheck.state, 'asked'), lte(ageCheck.expiresAt, now));
    const people = await this.db.select({ id: ageCheck.person }).from(ageCheck).where(late);
    const until = new Date(now);
    until.setUTCFullYear(until.getUTCFullYear() + 1);
    for (const { id } of people) {
      await this.db.transaction(async (tx) => {
        // Again and held: whoever sends it at this moment stays.
        const [still] = await tx
          .select({ id: ageCheck.person })
          .from(ageCheck)
          .where(and(eq(ageCheck.person, id), late))
          .for('update');
        if (!still) return;
        await blockWaysIn(tx, this.config.IDENTITY_HASH_KEY, id, 'underage', until);
        await tx.delete(user).where(eq(user.id, id));
      });
    }
  }

  async askAgain(now: Date, expiresAt: Date): Promise<void> {
    await this.db
      .update(ageCheck)
      .set({ state: 'asked', documentKey: null, selfieKey: null, sentAt: null, expiresAt })
      .where(and(eq(ageCheck.state, 'sent'), lte(ageCheck.expiresAt, now)));
  }

  async forget(now: Date): Promise<void> {
    await this.db.delete(measure).where(lte(measure.expiresAt, now));
    await this.db
      .delete(photoCandidate)
      .where(
        and(
          eq(photoCandidate.state, 'rejected'),
          lte(photoCandidate.createdAt, sql`now() - interval '30 days'`),
        ),
      );
    await this.db.delete(moderationSession).where(lte(moderationSession.expiresAt, now));
    await this.db.execute(
      sql`delete from moderation_log where created_at < now() - interval '1 year'`,
    );
  }
}
