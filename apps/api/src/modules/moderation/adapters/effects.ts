import { and, eq, sql } from 'drizzle-orm';
import type { Database } from '../../../db/database';
import { ageCheck, report, restriction } from '../../../db/schema';
import type { Restriction } from '../domain/measures';
import { hides, type OpenReport } from '../domain/reports';

export type Queries = Pick<Database, 'select' | 'insert' | 'update' | 'delete' | 'execute'>;

export const OPEN_REPORT = {
  id: report.id,
  reporter: report.reporter,
  reason: report.reason,
  createdAt: report.createdAt,
};

/** The same turn in which reports about that person are written. */
export const inTurn = (tx: Queries, person: string) =>
  tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${person}, 0))`);

export async function restrict(tx: Queries, person: string, next: Restriction | null) {
  await tx.delete(restriction).where(eq(restriction.person, person));
  if (next) await tx.insert(restriction).values({ person, ...next });
}

/** By reports nobody has read yet, or because their age is still to be proved. */
export async function stillHidden(
  tx: Queries,
  person: string,
  now: Date,
): Promise<Restriction | null> {
  const open: OpenReport[] = await tx
    .select(OPEN_REPORT)
    .from(report)
    .where(and(eq(report.reported, person), eq(report.state, 'open')));
  const [age] = await tx.select().from(ageCheck).where(eq(ageCheck.person, person));
  const pending = age && age.state !== 'proved';
  const why = pending ? 'underage' : hides(open, age?.state === 'proved', now);
  return why ? { kind: 'hidden', until: null, why } : null;
}
