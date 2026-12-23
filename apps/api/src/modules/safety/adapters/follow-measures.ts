import { and, eq, gt, isNull } from 'drizzle-orm';
import type { Database } from '../../../db/database';
import { ageCheck, measure, restriction } from '../../../db/schema';
import { ageCheckEnds, suspensionFrom } from '../../moderation/domain/measures';

type Queries = Pick<Database, 'select' | 'insert' | 'update' | 'delete' | 'execute'>;

/**
 * What was decided about someone follows them if they delete the account and come back with the same address:
 * otherwise that would end a suspension, or save them from proving their age.
 */
export async function followMeasures(tx: Queries, person: string, hash: string, now: Date) {
  const followed = await tx
    .update(measure)
    .set({ person, expiresAt: null })
    .where(and(isNull(measure.person), eq(measure.personHash, hash), gt(measure.expiresAt, now)))
    .returning({
      kind: measure.kind,
      rule: measure.rule,
      createdAt: measure.createdAt,
      annulledAt: measure.annulledAt,
    });
  const live = followed.filter(({ annulledAt }) => !annulledAt);
  // An age that was proved annuls the measure that asked for it.
  const unproved = live.some(({ kind }) => kind === 'age_check');
  if (unproved) {
    await tx
      .insert(ageCheck)
      .values({ person, state: 'asked', expiresAt: ageCheckEnds(now) })
      .onConflictDoNothing();
  }
  const next =
    suspensionFrom(live, now) ??
    (unproved ? { kind: 'hidden' as const, until: null, why: 'underage' as const } : null);
  if (!next) return;
  await tx.delete(restriction).where(eq(restriction.person, person));
  await tx.insert(restriction).values({ person, ...next });
}
