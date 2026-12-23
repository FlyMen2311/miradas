import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { CONFIG, type Config } from '../../../config/env';
import type { Database } from '../../../db/database';
import { DATABASE } from '../../../db/database.module';
import {
  ageCheck,
  measure,
  moderationLog,
  pendingObjectDeletion,
  profile,
  user,
} from '../../../db/schema';
import { blockWaysIn } from '../../identity/blocks';
import type { AgeChecks, AgeFile, AgeVerdict } from '../application/ports';
import { inTurn, type Queries, restrict, stillHidden } from './effects';

@Injectable()
export class DrizzleAgeChecks implements AgeChecks {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  async isAsked(userId: string): Promise<boolean> {
    const rows = await this.db
      .select({ person: ageCheck.person })
      .from(ageCheck)
      .where(and(eq(ageCheck.person, userId), inArray(ageCheck.state, ['asked', 'sent'])));
    return rows.length > 0;
  }

  async queue(keys: string[]): Promise<void> {
    await this.db
      .insert(pendingObjectDeletion)
      .values(keys.map((objectKey) => ({ objectKey })))
      .onConflictDoNothing();
  }

  async save(
    userId: string,
    { document, selfie }: { document: string; selfie: string },
    expiresAt: Date,
  ): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const saved = await tx
        .update(ageCheck)
        .set({
          state: 'sent',
          documentKey: document,
          selfieKey: selfie,
          sentAt: sql`now()`,
          expiresAt,
          notified: 'no',
        })
        .where(and(eq(ageCheck.person, userId), inArray(ageCheck.state, ['asked', 'sent'])))
        .returning({ person: ageCheck.person });
      if (saved.length === 0) return false;
      await tx
        .delete(pendingObjectDeletion)
        .where(inArray(pendingObjectDeletion.objectKey, [document, selfie]));
      return true;
    });
  }

  async waiting(moderator: string) {
    const rows = await this.db
      .select({ id: measure.id, sentAt: sql<Date>`${ageCheck.sentAt}`.mapWith(ageCheck.sentAt) })
      .from(ageCheck)
      .innerJoin(measure, this.asking())
      .where(and(eq(ageCheck.state, 'sent'), this.notParty(moderator)))
      .orderBy(asc(ageCheck.sentAt), asc(measure.id));
    return rows;
  }

  async read(moderator: string, id: string): Promise<AgeFile | null> {
    const [row] = await this.db
      .select({
        documentKey: ageCheck.documentKey,
        selfieKey: ageCheck.selfieKey,
        birthDate: profile.birthDate,
      })
      .from(ageCheck)
      .innerJoin(measure, this.asking())
      .leftJoin(profile, eq(profile.userId, ageCheck.person))
      .where(and(eq(measure.id, id), eq(ageCheck.state, 'sent'), this.notParty(moderator)));
    if (!row?.documentKey || !row.selfieKey) return null;
    await this.db.insert(moderationLog).values({ moderator, did: 'age_seen', measure: id });
    return { ...row, documentKey: row.documentKey, selfieKey: row.selfieKey };
  }

  async decide(
    moderator: string,
    id: string,
    documentKey: string,
    verdict: AgeVerdict,
    now: Date,
    expiresAt: Date,
  ): Promise<boolean> {
    const [about] = await this.db
      .select({ person: measure.person })
      .from(measure)
      .where(eq(measure.id, id));
    const person = about?.person;
    if (!person || person === moderator) return false;
    return this.db.transaction(async (tx) => {
      await inTurn(tx, person);
      const current = and(eq(ageCheck.person, person), eq(ageCheck.documentKey, documentKey));
      const none = { documentKey: null, selfieKey: null, sentAt: null };
      const decided = await tx
        .update(ageCheck)
        .set(
          verdict === 'adult'
            ? { state: 'proved', ...none, expiresAt: null }
            : { state: 'asked', ...none, expiresAt },
        )
        .where(current)
        .returning({ person: ageCheck.person });
      if (decided.length === 0) return false;
      await tx.insert(moderationLog).values({ moderator, did: 'decided', measure: id });
      if (verdict === 'adult') await this.backToNormal(tx, person, id, now);
      if (verdict === 'minor') await this.leave(tx, person, now);
      return true;
    });
  }

  /** It was right: it does not count against them. A suspension for something else stays. */
  private async backToNormal(tx: Queries, person: string, id: string, now: Date) {
    await tx.update(measure).set({ annulledAt: now }).where(eq(measure.id, id));
    const { rows } = await tx.execute(
      sql`select 1 from restriction where person = ${person} and kind = 'hidden'`,
    );
    if (rows.length > 0) await restrict(tx, person, await stillHidden(tx, person, now));
  }

  private async leave(tx: Queries, person: string, now: Date) {
    const until = new Date(now);
    until.setUTCFullYear(until.getUTCFullYear() + 1);
    await blockWaysIn(tx, this.config.IDENTITY_HASH_KEY, person, 'underage', until);
    await tx.delete(user).where(eq(user.id, person));
  }

  /** The measure by which it was asked for. */
  private asking() {
    return and(
      eq(measure.person, ageCheck.person),
      eq(measure.kind, 'age_check'),
      isNull(measure.annulledAt),
    );
  }

  private notParty(moderator: string) {
    return sql`(${measure.person} <> ${moderator} and not exists (
      select 1 from report r where r.reporter = ${moderator} and r.reported_hash = ${measure.personHash}
    ))`;
  }
}
