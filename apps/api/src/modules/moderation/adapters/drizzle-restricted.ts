import { Inject, Injectable } from '@nestjs/common';
import { gt, sql } from 'drizzle-orm';
import type { Database } from '../../../db/database';
import { DATABASE } from '../../../db/database.module';
import { restriction } from '../../../db/schema';
import type { Restricted } from '../application/ports';

@Injectable()
export class DrizzleRestricted implements Restricted {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  recent() {
    return this.db
      .select({ person: restriction.person, kind: restriction.kind })
      .from(restriction)
      .where(gt(restriction.createdAt, sql`now() - interval '1 minute'`));
  }
}
