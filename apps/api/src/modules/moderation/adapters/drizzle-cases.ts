import { Inject, Injectable } from '@nestjs/common';
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { Database } from '../../../db/database';
import { DATABASE } from '../../../db/database.module';
import {
  ageCheck,
  measure,
  moderationLog,
  photo,
  profile,
  report,
  restriction,
} from '../../../db/schema';
import type { CaseFile, Cases, Decision, DecisionResult, OpenCase } from '../application/ports';
import { ageCheckEnds, isPossible, measureExpires, restrictionAfter } from '../domain/measures';
import { hides, type OpenReport } from '../domain/reports';

type Queries = Pick<Database, 'select' | 'insert' | 'update' | 'delete' | 'execute'>;

const OPEN_REPORT = {
  id: report.id,
  reporter: report.reporter,
  reason: report.reason,
  createdAt: report.createdAt,
};

@Injectable()
export class DrizzleCases implements Cases {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async open(moderator: string): Promise<OpenCase[]> {
    const rows = await this.db
      .select({ ...OPEN_REPORT, hash: report.reportedHash, kind: restriction.kind })
      .from(report)
      .leftJoin(restriction, eq(restriction.person, report.reported))
      .where(and(eq(report.state, 'open'), this.notParty(moderator)))
      .orderBy(asc(report.createdAt), asc(report.id));
    const cases = new Map<string, OpenCase>();
    for (const { hash, kind, ...one } of rows) {
      const known = cases.get(hash);
      if (known) known.reports.push(one);
      else cases.set(hash, { id: one.id, reports: [one], hidden: kind === 'hidden' });
    }
    return [...cases.values()];
  }

  async read(moderator: string, id: string): Promise<CaseFile | null> {
    const about = await this.about(moderator, id);
    if (!about) return null;
    const { hash, person } = about;
    const [reports, [who], [age], [kept], measures] = await Promise.all([
      this.db
        .select({ ...OPEN_REPORT, text: report.text, messages: report.messages })
        .from(report)
        .where(and(eq(report.reportedHash, hash), eq(report.state, 'open')))
        .orderBy(asc(report.createdAt), asc(report.id)),
      this.db
        .select({
          name: profile.name,
          birthDate: profile.birthDate,
          hasPhoto: sql<boolean>`${photo.userId} is not null`,
        })
        .from(profile)
        .leftJoin(photo, eq(photo.userId, profile.userId))
        .where(eq(profile.userId, person ?? '')),
      this.db
        .select({ state: ageCheck.state })
        .from(ageCheck)
        .where(eq(ageCheck.person, person ?? '')),
      this.db
        .select({ kind: restriction.kind })
        .from(restriction)
        .where(eq(restriction.person, person ?? '')),
      this.db
        .select({
          kind: measure.kind,
          rule: measure.rule,
          note: measure.note,
          createdAt: measure.createdAt,
        })
        .from(measure)
        .where(and(eq(measure.personHash, hash), isNull(measure.annulledAt)))
        .orderBy(desc(measure.createdAt)),
    ]);
    if (reports.length === 0) return null;
    await this.db
      .insert(moderationLog)
      .values(reports.map((one) => ({ moderator, did: 'opened' as const, report: one.id })));
    return {
      reports,
      person: person ? (who ?? { name: null, birthDate: null, hasPhoto: false }) : null,
      hidden: kept?.kind === 'hidden',
      provedAge: age?.state === 'proved',
      measures,
    };
  }

  async photoKey(moderator: string, id: string): Promise<string | null> {
    const about = await this.about(moderator, id);
    if (!about?.person) return null;
    const [row] = await this.db
      .select({ key: photo.objectKey })
      .from(photo)
      .where(eq(photo.userId, about.person));
    return row?.key ?? null;
  }

  async decide(
    moderator: string,
    { reports: ids, measure: chosen }: Decision,
    now: Date,
  ): Promise<DecisionResult> {
    const about = await this.about(moderator, ids[0] ?? '');
    if (!about) return 'ALREADY_DECIDED';
    return this.db.transaction(async (tx) => {
      if (about.person) await inTurn(tx, about.person);
      const listed = await tx
        .select({ id: report.id, person: report.reported })
        .from(report)
        .where(
          and(
            inArray(report.id, ids),
            eq(report.reportedHash, about.hash),
            eq(report.state, 'open'),
          ),
        )
        .for('update');
      if (listed.length !== ids.length) return 'ALREADY_DECIDED';
      // Read here: the account may have gone since the page was opened.
      const person = listed[0]?.person ?? null;
      const [age] = person
        ? await tx.select().from(ageCheck).where(eq(ageCheck.person, person))
        : [];
      if (chosen && !isPossible(chosen.kind, person !== null, age?.state === 'proved')) {
        return 'NOT_POSSIBLE';
      }
      await tx
        .update(report)
        .set({ state: chosen ? 'acted' : 'dismissed', decidedAt: now })
        .where(inArray(report.id, ids));
      let decided: string | null = null;
      if (chosen) {
        const [row] = await tx
          .insert(measure)
          .values({
            ...chosen,
            person,
            personHash: about.hash,
            createdAt: now,
            expiresAt: measureExpires(chosen.kind, person !== null, now),
          })
          .returning({ id: measure.id });
        decided = row?.id ?? null;
      }
      if (person) await this.carryOut(tx, person, chosen, now);
      await tx
        .insert(moderationLog)
        .values(
          ids.map((id) => ({ moderator, did: 'decided' as const, report: id, measure: decided })),
        );
      return 'done';
    });
  }

  private async carryOut(tx: Queries, person: string, chosen: Decision['measure'], now: Date) {
    if (chosen?.kind === 'photo_removed') await tx.delete(photo).where(eq(photo.userId, person));
    if (chosen?.kind === 'name_removed') {
      await tx.update(profile).set({ name: null }).where(eq(profile.userId, person));
    }
    if (chosen?.kind === 'age_check') {
      await tx
        .insert(ageCheck)
        .values({ person, state: 'asked', expiresAt: ageCheckEnds(now) })
        .onConflictDoNothing();
    }
    const [current] = await tx
      .select({ kind: restriction.kind, until: restriction.until, why: restriction.why })
      .from(restriction)
      .where(eq(restriction.person, person));
    // Dismissing leaves a suspension as it was, like any lesser measure.
    const { kind, rule } = chosen ?? { kind: 'warning' as const, rule: 'other' as const };
    const next =
      restrictionAfter(kind, rule, current ?? null, now) ??
      (await this.stillHidden(tx, person, now));
    if (next === current) return;
    await tx.delete(restriction).where(eq(restriction.person, person));
    if (next) await tx.insert(restriction).values({ person, ...next });
  }

  /** By a report that came in meanwhile, or because their age is still to be proved. */
  private async stillHidden(tx: Queries, person: string, now: Date) {
    const open: OpenReport[] = await tx
      .select(OPEN_REPORT)
      .from(report)
      .where(and(eq(report.reported, person), eq(report.state, 'open')));
    const [age] = await tx.select().from(ageCheck).where(eq(ageCheck.person, person));
    const pending = age && age.state !== 'proved';
    const why = pending ? 'underage' : hides(open, age?.state === 'proved', now);
    return why ? { kind: 'hidden' as const, until: null, why } : null;
  }

  private async about(moderator: string, id: string) {
    const [row] = await this.db
      .select({ hash: report.reportedHash, person: report.reported })
      .from(report)
      .where(and(eq(report.id, id), eq(report.state, 'open'), this.notParty(moderator)));
    return row ?? null;
  }

  /** The whole case is left to another person: who reported it, whom, and also with their account now gone. */
  private notParty(moderator: string) {
    return sql`${report.reportedHash} not in (
      select mine.reported_hash from report mine
      where mine.state = 'open' and ${moderator} in (mine.reporter, mine.reported)
    )`;
  }
}

/** The same turn in which reports about that person are written. */
const inTurn = (tx: Queries, person: string) =>
  tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${person}, 0))`);
