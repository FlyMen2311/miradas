import { Inject, Injectable } from '@nestjs/common';
import { and, count, desc, eq, gt, inArray, isNull, ne, or, sql } from 'drizzle-orm';
import type { Database } from '../../../db/database';
import { DATABASE } from '../../../db/database.module';
import {
  ageCheck,
  appeal,
  measure,
  moderator,
  profile,
  report,
  restriction,
} from '../../../db/schema';
import type { OwnStanding, StandingStore } from '../application/ports';

@Injectable()
export class DrizzleStandingStore implements StandingStore {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async read(userId: string, now: Date): Promise<OwnStanding> {
    const [[kept], [age], measures, answers, [own], [moderates]] = await Promise.all([
      this.db
        .select({ kind: restriction.kind, until: restriction.until, why: restriction.why })
        .from(restriction)
        .where(
          and(
            eq(restriction.person, userId),
            or(isNull(restriction.until), gt(restriction.until, now)),
          ),
        ),
      this.db
        .select({ state: ageCheck.state, expiresAt: ageCheck.expiresAt })
        .from(ageCheck)
        .where(eq(ageCheck.person, userId)),
      this.db
        .select({
          id: measure.id,
          kind: measure.kind,
          rule: measure.rule,
          note: measure.note,
          automatic: measure.automatic,
          createdAt: measure.createdAt,
          seen: sql<boolean>`${measure.seenAt} is not null`,
          appealed: sql<boolean>`${appeal.measure} is not null`,
          accepted: appeal.accepted,
          answer: appeal.answer,
        })
        .from(measure)
        .leftJoin(appeal, eq(appeal.measure, measure.id))
        .where(eq(measure.person, userId))
        .orderBy(desc(measure.createdAt)),
      this.db
        .select({ state: report.state, howMany: count() })
        .from(report)
        .where(
          and(
            eq(report.reporter, userId),
            inArray(report.state, ['acted', 'dismissed']),
            eq(report.answerSeen, false),
          ),
        )
        .groupBy(report.state),
      this.db
        .select({ rulesVersion: profile.rulesVersion })
        .from(profile)
        .where(eq(profile.userId, userId)),
      this.db
        .select({ person: moderator.person })
        .from(moderator)
        .where(eq(moderator.person, userId)),
    ]);
    const answered = (state: string) => answers.find((row) => row.state === state)?.howMany ?? 0;
    return {
      restriction: kept ?? null,
      ageCheck:
        age?.expiresAt && age.state !== 'proved'
          ? { state: age.state, expiresAt: age.expiresAt }
          : null,
      measures: measures.map(({ appealed, accepted, answer, ...rest }) => ({
        ...rest,
        appeal: appealed ? { accepted, answer } : null,
      })),
      reportAnswers: { acted: answered('acted'), dismissed: answered('dismissed') },
      rulesVersion: own?.rulesVersion ?? null,
      moderates: Boolean(moderates),
    };
  }

  async seeReportAnswers(userId: string): Promise<void> {
    await this.db
      .update(report)
      .set({ answerSeen: true })
      .where(and(eq(report.reporter, userId), ne(report.state, 'open')));
  }

  async acceptRules(userId: string, version: number, now: Date): Promise<void> {
    const accepted = { rulesVersion: version, rulesAt: now };
    await this.db
      .insert(profile)
      .values({ userId, ...accepted })
      .onConflictDoUpdate({ target: profile.userId, set: accepted });
  }

  async seeMeasure(userId: string, id: string, now: Date): Promise<boolean> {
    const seen = await this.db
      .update(measure)
      .set({ seenAt: sql`coalesce(${measure.seenAt}, ${now.toISOString()}::timestamptz)` })
      .where(and(eq(measure.id, id), eq(measure.person, userId)))
      .returning({ id: measure.id });
    return seen.length > 0;
  }
}
