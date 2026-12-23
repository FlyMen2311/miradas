import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import type { Database } from '../../../db/database';
import { DATABASE } from '../../../db/database.module';
import type { ReviewNotices } from '../application/ports';

/** Any number of its own: only one copy of the API tells at a time. */
const NOTICE_LOCK = 7_002_007;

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
        const { rowCount } = await tx.execute(
          late
            ? sql`update report set notified = 'late' from (
                select r.id from report r left join restriction x on x.person = r.reported
                where r.state = 'open' and r.notified <> 'late' and r.created_at < ${at} - case
                  when r.reason in ('underage', 'harassment') or x.kind = 'hidden' then interval '24 hours'
                  else interval '72 hours' end
              ) overdue where report.id = overdue.id`
            : sql`update report set notified = 'new' where state = 'open' and notified = 'no'`,
        );
        if (!rowCount) return;
        await tell(
          people.map(({ email }) => email),
          late,
        );
      });
    }
  }
}
