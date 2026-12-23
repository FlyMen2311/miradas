import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gt, lte, or, type SQL, sql } from 'drizzle-orm';
import type { Database } from '../../../db/database';
import { DATABASE } from '../../../db/database.module';
import { coincidence, dismissal, look, mark, mutual, reunion } from '../../../db/schema';
import type { CoincidenceStore, Met } from '../application/ports';
import { LOOK } from '../domain/look';
import { heldApart, lastTogetherBefore, MARK } from '../domain/mark';
import { ordered, type Queries } from './between';

@Injectable()
export class DrizzleCoincidenceStore implements CoincidenceStore {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async renew(
    userId: string,
    others: string[],
    now: Date,
    stillVisible: (ids: string[]) => Promise<Set<string>>,
  ): Promise<void> {
    await this.db.transaction(async (tx) => {
      const everyone = [userId, ...others];
      // Shared by those who meet, and waited for by `forget`. In order, so that none waits for another in a circle.
      await tx.execute(sql`
        select pg_advisory_xact_lock_shared(key) from (
          select distinct hashtextextended(id, 0) as key
          from jsonb_array_elements_text(${JSON.stringify(everyone)}::jsonb) id order by key
        ) keys`);
      const visible = await stillVisible(everyone);
      if (!visible.has(userId)) return;
      await this.save(
        tx,
        userId,
        others.filter((id) => visible.has(id)),
        now,
      );
    });
  }

  private async save(db: Queries, userId: string, others: string[], now: Date): Promise<void> {
    if (others.length === 0) return;
    const expiresAt = lasts(now);
    const pairs = others
      .map((other) => ordered(userId, other))
      // Always in the same order: two requests that renew the same pairs at once must not wait for each other.
      .sort(([a, b], [c, d]) => (a === c ? (b < d ? -1 : 1) : a < c ? -1 : 1))
      .map(([personA, personB]) => ({ personA, personB, expiresAt }));
    // Before the coincidence says that they were together now.
    await this.noteReunions(db, pairs, now);
    await db
      .insert(coincidence)
      .values(pairs)
      .onConflictDoUpdate({
        target: [coincidence.personA, coincidence.personB],
        set: { expiresAt: sql`greatest(${coincidence.expiresAt}, excluded.expires_at)` },
      });
  }

  /** Of those who had marked each other, the ones who had been apart and have met again (spec 006, FR-004 and FR-005). */
  private async noteReunions(
    db: Queries,
    pairs: { personA: string; personB: string }[],
    now: Date,
  ): Promise<void> {
    const latestAt = new Date(now.getTime() + MARK.toldByMs);
    const both = JSON.stringify(pairs.map(({ personA, personB }) => ({ a: personA, b: personB })));
    await db.execute(sql`
      insert into ${reunion} (person_a, person_b, arrives_at, latest_at)
      select a, b, ${heldApart(latestAt, now).toISOString()}::timestamptz, ${latestAt.toISOString()}::timestamptz
      from jsonb_to_recordset(${both}::jsonb) as pair (a text, b text)
      where exists (select 1 from ${mark} where marker = a and person = b and expires_at > ${now.toISOString()})
        and exists (select 1 from ${mark} where marker = b and person = a and expires_at > ${now.toISOString()})
        and not exists (
          select 1 from ${coincidence}
          where person_a = a and person_b = b and expires_at > ${lasts(lastTogetherBefore(now)).toISOString()}
        )
      on conflict do nothing`);
  }

  async list(userId: string, now: Date, limit: number, after?: string): Promise<Met[]> {
    const rows = await this.met(
      userId,
      now,
      and(
        sql`not ${DISMISSED}`,
        sql`${mutual.id} is null`,
        after ? gt(coincidence.id, after) : undefined,
      ),
    )
      .orderBy(coincidence.id)
      .limit(limit);
    return rows;
  }

  async find(userId: string, id: string, now: Date): Promise<Met | null> {
    const [row] = await this.met(userId, now, eq(coincidence.id, id));
    return row ?? null;
  }

  async dismiss(viewer: string, person: string, until: Date): Promise<void> {
    await this.db
      .insert(dismissal)
      .values({ viewer, person, until })
      .onConflictDoUpdate({ target: [dismissal.viewer, dismissal.person], set: { until } });
  }

  async undoDismissal(viewer: string, person: string): Promise<void> {
    await this.db
      .delete(dismissal)
      .where(and(eq(dismissal.viewer, viewer), eq(dismissal.person, person)));
  }

  async forget(userId: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      // Waits for whoever is being noted as having met them right now, and then erases that too.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId}, 0))`);
      await tx.delete(coincidence).where(ofOne(userId));
    });
  }

  async forgetExpired(now: Date): Promise<void> {
    await this.db.delete(coincidence).where(lte(coincidence.expiresAt, now));
    // It still hides a coincidence completed before its end, and that one lasts a day more.
    await this.db
      .delete(dismissal)
      .where(lte(dismissal.until, new Date(now.getTime() - 24 * 60 * 60_000)));
  }

  private met(userId: string, now: Date, more: SQL | undefined) {
    const person = sql<string>`case when ${coincidence.personA} = ${userId}
      then ${coincidence.personB} else ${coincidence.personA} end`;
    return this.db
      .select({
        id: coincidence.id,
        person,
        dismissed: sql<boolean>`${DISMISSED}`,
        looked: sql<boolean>`${look.id} is not null`,
        marked: sql<boolean>`${mark.id} is not null`,
        mutual: sql<boolean>`${mutual.id} is not null`,
      })
      .from(coincidence)
      .leftJoin(dismissal, and(eq(dismissal.viewer, userId), eq(dismissal.person, person)))
      .leftJoin(
        look,
        and(
          eq(look.sender, userId),
          eq(look.recipient, person),
          gt(look.sentAt, new Date(now.getTime() - LOOK.againMs)),
        ),
      )
      .leftJoin(
        mark,
        and(eq(mark.marker, userId), eq(mark.person, person), gt(mark.expiresAt, now)),
      )
      .leftJoin(
        mutual,
        and(eq(mutual.personA, coincidence.personA), eq(mutual.personB, coincidence.personB)),
      )
      .where(and(ofOne(userId), gt(coincidence.expiresAt, now), more))
      .$dynamic();
  }
}

/** 24 hours after the last time they completed a while together. */
const lasts = (togetherAt: Date) => new Date(togetherAt.getTime() + 24 * 60 * 60_000);

const ofOne = (userId: string) =>
  or(eq(coincidence.personA, userId), eq(coincidence.personB, userId));

/** They were together for the last time (24 hours before its end) before the dismissal ended (data-model.md). */
export const DISMISSED = sql`coalesce(${coincidence.expiresAt} - interval '24 hours' <= ${dismissal.until}, false)`;
