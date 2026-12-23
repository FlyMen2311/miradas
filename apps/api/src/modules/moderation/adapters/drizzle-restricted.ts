import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gt, lte, sql } from 'drizzle-orm';
import type { Database } from '../../../db/database';
import { DATABASE } from '../../../db/database.module';
import { restriction } from '../../../db/schema';
import type { Restricted } from '../application/ports';
import { inTurn, restrict, stillHidden } from './effects';

@Injectable()
export class DrizzleRestricted implements Restricted {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  recent() {
    return this.db
      .select({ person: restriction.person, kind: restriction.kind })
      .from(restriction)
      .where(gt(restriction.createdAt, sql`now() - interval '1 minute'`));
  }

  async end(): Promise<void> {
    const over = lte(restriction.until, sql`now()`);
    const people = await this.db
      .select({ person: restriction.person })
      .from(restriction)
      .where(over);
    for (const { person } of people) {
      await this.db.transaction(async (tx) => {
        await inTurn(tx, person);
        // Again: another decision may have come meanwhile.
        const ended = await tx
          .delete(restriction)
          .where(and(eq(restriction.person, person), over))
          .returning({ person: restriction.person });
        if (ended.length > 0) await restrict(tx, person, await stillHidden(tx, person, new Date()));
      });
    }
  }
}
