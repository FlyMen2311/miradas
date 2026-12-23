import { SetMetadata } from '@nestjs/common';
import { and, eq, gt, inArray, isNull, or, sql } from 'drizzle-orm';
import type { Database } from '../../db/database';
import { profile, restriction } from '../../db/schema';
import { RULES_VERSION } from '../moderation/domain/rules-version';

export type Standing = 'good' | 'hidden' | 'suspended';

/** The only reading of who has a restriction now: one whose time is up no longer counts (spec 007, research D4). */
export async function restricted(
  db: Database,
  people: string[],
): Promise<Map<string, Exclude<Standing, 'good'>>> {
  if (people.length === 0) return new Map();
  const rows = await db
    .select({ person: restriction.person, kind: restriction.kind })
    .from(restriction)
    .where(
      and(
        inArray(restriction.person, people),
        or(isNull(restriction.until), gt(restriction.until, sql`now()`)),
      ),
    );
  return new Map(rows.map(({ person, kind }) => [person, kind]));
}

/** The least that a route asks of the account; without a mark, not being suspended. */
export const LEAST_STANDING = 'least-standing';

/** For what reaches other people: not while a report about the person is being read. */
export const InGoodStanding = () => SetMetadata(LEAST_STANDING, 'good' satisfies Standing);

/** For what nobody can be denied: knowing why, appealing and leaving. */
export const EvenIfSuspended = () => SetMetadata(LEAST_STANDING, 'suspended' satisfies Standing);

export const RULES = 'rules-accepted';

/** For what others may come to see: not before accepting the rules as they are now (spec 007, FR-019). */
export const WithRules = () => SetMetadata(RULES, true);

/** Whether that person has accepted the version of the rules that is in force. */
export async function rulesAccepted(db: Database, userId: string): Promise<boolean> {
  const [own] = await db
    .select({ version: profile.rulesVersion })
    .from(profile)
    .where(eq(profile.userId, userId));
  return own?.version === RULES_VERSION;
}

/** The code of the refusal, or null if the route is open to that account. */
export function refusal(standing: Standing, least: Standing): 'SUSPENDED' | 'UNDER_REVIEW' | null {
  if (standing === 'suspended' && least !== 'suspended') return 'SUSPENDED';
  if (standing === 'hidden' && least === 'good') return 'UNDER_REVIEW';
  return null;
}
