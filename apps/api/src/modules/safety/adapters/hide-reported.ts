import { and, eq, lte, sql } from 'drizzle-orm';
import type { Database } from '../../../db/database';
import { ageCheck, report, restriction } from '../../../db/schema';
import { hides } from '../../moderation/domain/reports';

type Queries = Pick<Database, 'select' | 'insert' | 'execute'>;

/** Reports about the same person are written in turns: otherwise two at once would each miss the other. */
export const inTurn = (tx: Queries, person: string) =>
  tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${person}, 0))`);

/** In the transaction that writes a report, or gives a person who came back theirs (FR-011, research D5). */
export async function hideIfReported(tx: Queries, person: string, now: Date): Promise<void> {
  const open = await tx
    .select({
      id: report.id,
      reporter: report.reporter,
      reason: report.reason,
      createdAt: report.createdAt,
    })
    .from(report)
    .where(and(eq(report.reported, person), eq(report.state, 'open')));
  const [proved] = await tx
    .select({ person: ageCheck.person })
    .from(ageCheck)
    .where(and(eq(ageCheck.person, person), eq(ageCheck.state, 'proved')));
  const why = hides(open, Boolean(proved), now);
  if (!why) return;
  await tx
    .insert(restriction)
    .values({ person, kind: 'hidden', why, createdAt: now })
    // Whoever is suspended stays so; a suspension whose time is up no longer counts.
    .onConflictDoUpdate({
      target: restriction.person,
      set: { kind: 'hidden', why, until: null, createdAt: now },
      setWhere: lte(restriction.until, now),
    });
}
