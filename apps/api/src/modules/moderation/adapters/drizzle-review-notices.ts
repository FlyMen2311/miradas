import { Inject, Injectable } from '@nestjs/common';
import { type SQL, sql } from 'drizzle-orm';
import type { Database } from '../../../db/database';
import { DATABASE } from '../../../db/database.module';
import type { ReviewNotices } from '../application/ports';

/** Any number of its own: only one copy of the API tells at a time. */
const NOTICE_LOCK = 7_002_007;

const newOnes = [
  sql`update report set notified = 'new' where state = 'open' and notified = 'no'`,
  sql`update appeal set notified = 'new' where accepted is null and notified = 'no'`,
  sql`update age_check set notified = 'new' where state = 'sent' and notified = 'no'`,
  sql`update photo_candidate set notified = 'new' where state = 'review' and notified = 'no'`,
];

/** The limits of FR-004 and FR-015, the same as in the list. */
const lateOnes = (at: SQL) => [
  sql`update report set notified = 'late' from (
    select r.id from report r left join restriction x on x.person = r.reported
    where r.state = 'open' and r.notified <> 'late' and r.created_at < ${at} - case
      when r.reason in ('underage', 'harassment') or x.kind = 'hidden' then interval '24 hours'
      else interval '72 hours' end
  ) overdue where report.id = overdue.id`,
  sql`update appeal set notified = 'late'
    where accepted is null and notified <> 'late' and created_at < ${at} - interval '7 days'`,
  sql`update age_check set notified = 'late'
    where state = 'sent' and notified <> 'late' and sent_at < ${at} - interval '72 hours'`,
  sql`update photo_candidate set notified = 'late'
    where state = 'review' and notified <> 'late' and review_at < ${at} - interval '72 hours'`,
];

@Injectable()
export class DrizzleReviewNotices implements ReviewNotices {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async pending(now: Date, tell: (to: string[], late: boolean) => Promise<void>): Promise<void> {
    const at = sql`${now.toISOString()}::timestamptz`;
    for (const late of [true, false]) {
      await this.db.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(${NOTICE_LOCK})`);
        const { rows: people } = await tx.execute<{ email: string }>(
          sql`select u.email from moderator m join "user" u on u.id = m.person order by 1`,
        );
        // Without anyone to tell, it waits until there is.
        if (people.length === 0) return;
        const queries = late ? lateOnes(at) : newOnes;
        let howMany = 0;
        for (const query of queries) howMany += (await tx.execute(query)).rowCount ?? 0;
        if (howMany === 0) return;
        await tell(
          people.map(({ email }) => email),
          late,
        );
      });
    }
  }
}
