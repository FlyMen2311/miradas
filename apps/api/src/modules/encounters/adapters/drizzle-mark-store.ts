import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, gt, inArray, lt, lte, or, sql } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import type { Database } from '../../../db/database';
import { DATABASE } from '../../../db/database.module';
import { block, look, mark, mutual, profile, reunion } from '../../../db/schema';
import type { Mark, MarkStore, Reunion } from '../application/ports';
import { MARK, markEnds } from '../domain/mark';
import { between } from './between';

const both = ([a, b]: [string, string]) =>
  or(and(eq(mark.marker, a), eq(mark.person, b)), and(eq(mark.marker, b), eq(mark.person, a)));

const ofPair = ([a, b]: [string, string]) => and(eq(reunion.personA, a), eq(reunion.personB, b));

@Injectable()
export class DrizzleMarkStore implements MarkStore {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  mark(userId: string, person: string, now: Date): Promise<'marked' | 'off' | 'too many'> {
    return this.db.transaction(async (tx) => {
      // Turning it off, and marking from another phone, wait here: neither can leave one mark too many.
      const [own] = await tx
        .select({ on: profile.secondChance })
        .from(profile)
        .where(eq(profile.userId, userId))
        .for('update');
      if (!own?.on) return 'off';
      const marked = await tx
        .select({ person: mark.person })
        .from(mark)
        .where(and(eq(mark.marker, userId), gt(mark.expiresAt, now)));
      if (marked.some((one) => one.person === person)) return 'marked';
      if (marked.length >= MARK.most) return 'too many';
      const expiresAt = markEnds(now);
      await tx
        .insert(mark)
        .values({ marker: userId, person, expiresAt })
        // Over, and not erased yet.
        .onConflictDoUpdate({ target: [mark.marker, mark.person], set: { expiresAt } });
      return 'marked';
    });
  }

  async unmark(userId: string, person: string): Promise<void> {
    await this.db.delete(mark).where(and(eq(mark.marker, userId), eq(mark.person, person)));
  }

  list(userId: string, now: Date): Promise<Mark[]> {
    return this.db
      .select({ id: mark.id, person: mark.person, expiresAt: mark.expiresAt })
      .from(mark)
      .where(and(eq(mark.marker, userId), gt(mark.expiresAt, now)))
      .orderBy(asc(mark.expiresAt), asc(mark.id));
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.db.delete(mark).where(and(eq(mark.marker, userId), eq(mark.id, id)));
  }

  async waiting(now: Date): Promise<Reunion[]> {
    const rows = await this.db
      .select()
      .from(reunion)
      .where(and(gt(reunion.arrivesAt, now), lt(reunion.arrivesAt, reunion.latestAt)));
    return rows.map(({ personA, personB, latestAt }) => ({ pair: [personA, personB], latestAt }));
  }

  async hold(reunions: { pair: [string, string]; until: Date }[], now: Date): Promise<void> {
    if (reunions.length === 0) return;
    const held = JSON.stringify(
      reunions.map(({ pair: [a, b], until }) => ({ a, b, until: until.toISOString() })),
    );
    await this.db.execute(sql`
      update ${reunion} set arrives_at = held.until
      from jsonb_to_recordset(${held}::jsonb) as held (a text, b text, until timestamptz)
      where person_a = held.a and person_b = held.b and arrives_at > ${now.toISOString()}`);
  }

  async due(now: Date): Promise<[string, string][]> {
    const rows = await this.db.select().from(reunion).where(lte(reunion.arrivesAt, now));
    return rows.map(({ personA, personB }) => [personA, personB]);
  }

  tell(pair: [string, string], now: Date): Promise<void> {
    const [personA, personB] = pair;
    return between(this.db, personA, personB, async (tx) => {
      // Held, so that a block at the same time waits and then finds the pair (0015_mark-triggers.sql). One that has only
      // run out still counts: they met while it was in force.
      const marks = await tx
        .select({ id: mark.id })
        .from(mark)
        .where(both(pair))
        .orderBy(asc(mark.marker))
        .for('update');
      const [due] = await tx
        .delete(reunion)
        .where(and(ofPair(pair), lte(reunion.arrivesAt, now)))
        .returning();
      if (!due || marks.length < 2) return;
      // As when two looks cross: there is nothing left to answer.
      await tx
        .update(look)
        .set({ arrivesAt: null })
        .where(and(inArray(look.sender, pair), inArray(look.recipient, pair)));
      await tx.insert(mutual).values({ personA, personB, again: true }).onConflictDoNothing();
    });
  }

  async drop(pair: [string, string]): Promise<void> {
    await this.db.delete(reunion).where(ofPair(pair));
  }

  async forgetExpired(now: Date): Promise<void> {
    const areThey = (a: AnyPgColumn, b: AnyPgColumn) => sql`(
      (${a} = ${mark.marker} and ${b} = ${mark.person}) or (${a} = ${mark.person} and ${b} = ${mark.marker})
    )`;
    await this.db.delete(mark).where(
      or(
        and(
          lte(mark.expiresAt, now),
          sql`not exists (select 1 from ${reunion} where ${areThey(reunion.personA, reunion.personB)})`,
        ),
        // Put at the same moment as what should have erased it, which could not see it yet.
        sql`exists (select 1 from ${block} where ${areThey(block.blocker, block.blocked)})`,
        sql`exists (select 1 from ${mutual} where ${areThey(mutual.personA, mutual.personB)})`,
      ),
    );
  }
}
