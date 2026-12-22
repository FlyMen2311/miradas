import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gt, inArray, isNull, lte, sql } from 'drizzle-orm';
import { CONFIG, type Config } from '../../../config/env';
import type { Database } from '../../../db/database';
import { DATABASE } from '../../../db/database.module';
import { block, report, user } from '../../../db/schema';
import { fingerprint } from '../../identity/fingerprint';
import type { SafetyStore } from '../application/ports';
import type { Report } from '../domain/report';
import type { Somebody } from '../domain/ticket';

type Queries = Pick<Database, 'select' | 'insert' | 'update'>;

@Injectable()
export class DrizzleSafetyStore implements SafetyStore {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  async identify(ids: string[]): Promise<Somebody[]> {
    const rows = await this.db
      .select({ id: user.id, email: user.email })
      .from(user)
      .where(inArray(user.id, ids));
    return rows.map(({ id, email }) => ({ id, hash: this.hash(email) }));
  }

  async block(blocker: string, person: Somebody, now: Date): Promise<void> {
    await this.db.transaction((tx) => this.keepBlock(tx, blocker, person, now));
  }

  async report(
    reporter: string,
    person: Somebody,
    { reason, text }: Pick<Report, 'reason' | 'text'>,
    now: Date,
  ): Promise<void> {
    await this.db.transaction(async (tx) => {
      const { account, expiresAt } = await this.end(tx, person, now);
      await tx.insert(report).values({
        reporter,
        reported: account,
        reportedHash: person.hash,
        reason,
        text,
        expiresAt,
      });
      await this.keepBlock(tx, reporter, person, now);
    });
  }

  async recover(userId: string, now: Date): Promise<void> {
    const [person] = await this.identify([userId]);
    if (!person) return;
    const { hash } = person;
    await this.db.transaction(async (tx) => {
      // One for each blocker, even if this address has come and gone more than once.
      await tx.execute(sql`
        update ${block} set blocked = ${userId}, expires_at = null
        where id in (
          select distinct on (blocker) id from ${block}
          where blocked is null and blocked_hash = ${hash} and expires_at > ${now.toISOString()}
          order by blocker, id
        ) and not exists (
          select 1 from ${block} mine where mine.blocker = ${block}.blocker and mine.blocked = ${userId}
        )`);
      await tx
        .update(report)
        .set({ reported: userId, expiresAt: null })
        .where(
          and(isNull(report.reported), eq(report.reportedHash, hash), gt(report.expiresAt, now)),
        );
    });
  }

  async forgetExpired(now: Date): Promise<void> {
    await this.db.delete(block).where(lte(block.expiresAt, now));
    await this.db.delete(report).where(lte(report.expiresAt, now));
  }

  private async keepBlock(tx: Queries, blocker: string, person: Somebody, now: Date) {
    const { account, expiresAt } = await this.end(tx, person, now);
    if (!account) {
      const [kept] = await tx
        .select({ id: block.id })
        .from(block)
        .where(and(eq(block.blocker, blocker), eq(block.blockedHash, person.hash)));
      if (kept) return;
    }
    await tx
      .insert(block)
      .values({ blocker, blocked: account, blockedHash: person.hash, expiresAt })
      .onConflictDoNothing();
  }

  /** A deleted account no longer sets off the trigger that gives the row its year. */
  private async end(tx: Queries, person: Somebody, now: Date) {
    // Held until the row is written: an account deleted at the same time waits, and then the trigger sees the row.
    const [row] = await tx
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, person.id))
      .for('key share');
    if (row) return { account: row.id, expiresAt: null };
    const expiresAt = new Date(now);
    expiresAt.setUTCFullYear(expiresAt.getUTCFullYear() + 1);
    return { account: null, expiresAt };
  }

  private hash(email: string): string {
    return fingerprint(this.config.IDENTITY_HASH_KEY, email);
  }
}
