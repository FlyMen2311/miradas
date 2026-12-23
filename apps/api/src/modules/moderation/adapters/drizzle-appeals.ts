import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { Database } from '../../../db/database';
import { DATABASE } from '../../../db/database.module';
import { ageCheck, appeal, measure, moderationLog, report } from '../../../db/schema';
import type { AppealFile, AppealResult, Appeals, WaitingAppeal } from '../application/ports';
import { appealState } from '../domain/appeal';
import { suspensionFrom } from '../domain/measures';
import { inTurn, OPEN_REPORT, type Queries, restrict, stillHidden } from './effects';

@Injectable()
export class DrizzleAppeals implements Appeals {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async make(userId: string, id: string, text: string, now: Date): Promise<AppealResult> {
    const [own] = await this.db
      .select({ createdAt: measure.createdAt, accepted: appeal.accepted, made: appeal.measure })
      .from(measure)
      .leftJoin(appeal, eq(appeal.measure, measure.id))
      .where(and(eq(measure.id, id), eq(measure.person, userId)));
    if (!own) return 'NOT_FOUND';
    const state = appealState(own.createdAt, own.made ? { accepted: own.accepted } : null, now);
    if (state === 'too_late') return 'TOO_LATE';
    if (state !== 'possible') return 'ALREADY_APPEALED';
    const made = await this.db
      .insert(appeal)
      .values({ measure: id, text, createdAt: now })
      .onConflictDoNothing()
      .returning({ measure: appeal.measure });
    return made.length > 0 ? 'done' : 'ALREADY_APPEALED';
  }

  waiting(moderator: string): Promise<WaitingAppeal[]> {
    return this.db
      .select({ id: appeal.measure, createdAt: appeal.createdAt })
      .from(appeal)
      .innerJoin(measure, eq(measure.id, appeal.measure))
      .where(and(isNull(appeal.accepted), this.notParty(moderator)))
      .orderBy(asc(appeal.createdAt), asc(appeal.measure));
  }

  async read(moderator: string, id: string): Promise<AppealFile | null> {
    const [row] = await this.db
      .select({
        kind: measure.kind,
        rule: measure.rule,
        note: measure.note,
        automatic: measure.automatic,
        createdAt: measure.createdAt,
        text: appeal.text,
        appealedAt: appeal.createdAt,
      })
      .from(appeal)
      .innerJoin(measure, eq(measure.id, appeal.measure))
      .where(and(eq(appeal.measure, id), isNull(appeal.accepted), this.notParty(moderator)));
    if (!row) return null;
    const reports = await this.db
      .select({ ...OPEN_REPORT, text: report.text, messages: report.messages })
      .from(report)
      .where(inArray(report.id, decidedOn(this.db, id)))
      .orderBy(asc(report.createdAt), asc(report.id));
    await this.db.insert(moderationLog).values({ moderator, did: 'opened', measure: id });
    return { ...row, reports };
  }

  async answer(
    moderator: string,
    id: string,
    { accepted, text }: { accepted: boolean; text: string },
    now: Date,
  ): Promise<boolean> {
    const [about] = await this.db
      .select({ person: measure.person })
      .from(measure)
      .where(and(eq(measure.id, id), this.notParty(moderator)));
    if (!about) return false;
    return this.db.transaction(async (tx) => {
      if (about.person) await inTurn(tx, about.person);
      const answered = await tx
        .update(appeal)
        .set({ accepted, answer: text, answeredAt: now })
        .where(and(eq(appeal.measure, id), isNull(appeal.accepted)))
        .returning({ measure: appeal.measure });
      if (answered.length === 0) return false;
      await tx.insert(moderationLog).values({ moderator, did: 'answered', measure: id });
      // Told again: whoever had read the measure has now its answer to read.
      const change = accepted ? { annulledAt: now, seenAt: null } : { seenAt: null };
      const [annulled] = await tx
        .update(measure)
        .set(change)
        .where(eq(measure.id, id))
        .returning({ person: measure.person, kind: measure.kind });
      if (accepted && annulled?.person)
        await this.takeAway(tx, annulled.person, annulled.kind, now);
      return true;
    });
  }

  /** A photo or a name that was removed is not kept: the person can put it again. */
  private async takeAway(tx: Queries, person: string, kind: string, now: Date) {
    if (kind === 'age_check') {
      await tx
        .delete(ageCheck)
        .where(and(eq(ageCheck.person, person), inArray(ageCheck.state, ['asked', 'sent'])));
    }
    const left = await tx
      .select({ kind: measure.kind, rule: measure.rule, createdAt: measure.createdAt })
      .from(measure)
      .where(and(eq(measure.person, person), isNull(measure.annulledAt)));
    await restrict(tx, person, suspensionFrom(left, now) ?? (await stillHidden(tx, person, now)));
  }

  private notParty(moderator: string) {
    return sql`(${measure.person} is distinct from ${moderator} and not exists (
      select 1 from report r where r.reporter = ${moderator} and r.reported_hash = ${measure.personHash}
    ))`;
  }
}

/** The reports a measure came from, as they were noted down. */
const decidedOn = (db: Database, id: string) =>
  db
    .select({ id: sql<string>`${moderationLog.report}` })
    .from(moderationLog)
    .where(and(eq(moderationLog.measure, id), eq(moderationLog.did, 'decided')));
