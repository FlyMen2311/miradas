import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gt, isNotNull, lte, or, type SQL, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { Database } from '../../../db/database';
import { DATABASE } from '../../../db/database.module';
import { coincidence, dismissal, look, lookSpent, message, mutual } from '../../../db/schema';
import type { LookStore, Mutual, Seen, Waiting } from '../application/ports';
import { allowance, arrival, LOOK, type When } from '../domain/look';
import { DISMISSED } from './drizzle-coincidence-store';

type Queries = Pick<Database, 'select' | 'insert' | 'update' | 'delete' | 'execute'>;

const DAY_MS = 24 * 60 * 60_000;
const ago = (now: Date, ms: number) => new Date(now.getTime() - ms);
const ordered = (a: string, b: string): [string, string] => (a < b ? [a, b] : [b, a]);

/** What the sender sees: it depends only on when it was sent. */
const live = (now: Date) => and(isNotNull(look.arrivesAt), gt(look.sentAt, ago(now, LOOK.sentMs)));

const arrived = (now: Date) =>
  and(live(now), lte(look.arrivesAt, now), gt(look.arrivesAt, ago(now, LOOK.answerMs)));

const from = (sender: string, recipient: string) =>
  and(eq(look.sender, sender), eq(look.recipient, recipient));

/**
 * Who let a look pass has not said yes to that person either: a look of theirs that was on its way does not arrive. It
 * would tell the other that theirs had been refused, because two that cross become a mutual one.
 */
const back = alias(look, 'back');
const NOT_REFUSED = sql`not ${look.passed} and not exists (
  select 1 from ${look} ${sql.raw('"back"')}
  where ${back.sender} = ${look.recipient} and ${back.recipient} = ${look.sender} and ${back.passed}
)`;

/** The other one, and the last message that this one has read. */
export const ownSide = (userId: string) => ({
  person: sql<string>`case when ${mutual.personA} = ${userId} then ${mutual.personB} else ${mutual.personA} end`,
  read: sql<number>`coalesce(case when ${mutual.personA} = ${userId} then ${mutual.readA} else ${mutual.readB} end, 0)`,
});

@Injectable()
export class DrizzleLookStore implements LookStore {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  received(userId: string, now: Date, limit: number, after?: string): Promise<Seen[]> {
    return this.db
      .select({ id: look.id, person: look.sender })
      .from(look)
      .where(and(eq(look.recipient, userId), arrived(now), NOT_REFUSED, next(after)))
      .orderBy(look.id)
      .limit(limit);
  }

  sent(userId: string, now: Date, limit: number, after?: string): Promise<Seen[]> {
    return this.db
      .select({ id: look.id, person: look.recipient })
      .from(look)
      .where(and(eq(look.sender, userId), live(now), next(after)))
      .orderBy(look.id)
      .limit(limit);
  }

  mutual(userId: string, limit: number, after?: string): Promise<Mutual[]> {
    return this.pairs(this.db, userId, after ? gt(mutual.id, after) : undefined)
      .orderBy(mutual.id)
      .limit(limit);
  }

  unread(userId: string, limit: number): Promise<Seen[]> {
    const { read, person } = ownSide(userId);
    return this.db
      .select({ id: mutual.id, person })
      .from(mutual)
      .where(
        and(
          or(eq(mutual.personA, userId), eq(mutual.personB, userId)),
          sql`exists (
            select 1 from ${message}
            where ${message.mutual} = ${mutual.id} and ${message.sender} <> ${userId} and ${message.number} > ${read}
          )`,
        ),
      )
      .limit(limit);
  }

  async findReceived(userId: string, id: string, now: Date, evenPassed = false) {
    const [row] = await this.db
      .select({ id: look.id, person: look.sender })
      .from(look)
      .where(
        and(
          eq(look.id, id),
          eq(look.recipient, userId),
          arrived(now),
          evenPassed ? undefined : NOT_REFUSED,
        ),
      );
    return row ?? null;
  }

  async findSent(userId: string, id: string, now: Date): Promise<Seen | null> {
    const [row] = await this.db
      .select({ id: look.id, person: look.recipient })
      .from(look)
      .where(and(eq(look.id, id), eq(look.sender, userId), live(now)));
    return row ?? null;
  }

  async findMutual(userId: string, id: string): Promise<Mutual | null> {
    const [row] = await this.pairs(this.db, userId, eq(mutual.id, id));
    return row ?? null;
  }

  spent(userId: string, now: Date): Promise<Date[]> {
    return this.spentBy(this.db, userId, now);
  }

  send(userId: string, { id, person }: Seen, when: When, now: Date) {
    return this.between(userId, person, async (tx) => {
      // As the other one sees it: whether they had taken this person out of their «Cerca».
      const [met] = await tx
        .select({ dismissed: sql<boolean>`${DISMISSED}`, mutual: mutual.id })
        .from(coincidence)
        .leftJoin(dismissal, and(eq(dismissal.viewer, person), eq(dismissal.person, userId)))
        .leftJoin(
          mutual,
          and(eq(mutual.personA, coincidence.personA), eq(mutual.personB, coincidence.personB)),
        )
        .where(and(eq(coincidence.id, id), gt(coincidence.expiresAt, now)));
      if (!met || met.mutual) return 'gone';
      const [before] = await tx
        .select({ sentAt: look.sentAt })
        .from(look)
        .where(and(from(userId, person), gt(look.sentAt, ago(now, LOOK.againMs))));
      if (before) return 'sent';
      if (allowance(await this.spentBy(tx, userId, now), now).left === 0) return 'none left';

      await tx.insert(lookSpent).values({ person: userId, spentAt: now });
      // Looking at someone takes back having let theirs pass; and theirs says more than having taken this one out.
      const [theirs] = await tx
        .update(look)
        .set({ passed: false })
        .where(from(person, userId))
        .returning({ live: sql<boolean>`${live(now)}` });
      const row = {
        sentAt: now,
        arrivesAt: arrival(when, now),
        passed: met.dismissed && !theirs?.live,
      };
      await tx
        .insert(look)
        .values({ sender: userId, recipient: person, ...row })
        .onConflictDoUpdate({
          target: [look.sender, look.recipient],
          set: { id: sql`gen_random_uuid()`, ...row },
        });
      await this.cross(tx, userId, person, now);
      return 'sent';
    });
  }

  async accept(userId: string, id: string, now: Date): Promise<Mutual | null> {
    const [mine] = await this.db
      .select({ sender: look.sender })
      .from(look)
      .where(and(eq(look.id, id), eq(look.recipient, userId)));
    if (!mine) return null;
    return this.between(userId, mine.sender, async (tx) => {
      const [pending] = await tx
        .select({ id: look.id })
        .from(look)
        .where(and(eq(look.id, id), arrived(now), NOT_REFUSED));
      if (pending) await this.join(tx, userId, mine.sender, userId);
      const [a, b] = ordered(userId, mine.sender);
      const [row] = await this.pairs(tx, userId, and(eq(mutual.personA, a), eq(mutual.personB, b)));
      return row ?? null;
    });
  }

  pass(userId: string, { id, person }: Seen, until: Date, now: Date): Promise<void> {
    return this.between(userId, person, async (tx) => {
      const passed = await tx
        .update(look)
        .set({ passed: true })
        .where(and(eq(look.id, id), eq(look.recipient, userId), arrived(now)))
        .returning({ id: look.id });
      if (passed.length === 0) return;
      await tx
        .insert(dismissal)
        .values({ viewer: userId, person, until })
        .onConflictDoUpdate({ target: [dismissal.viewer, dismissal.person], set: { until } });
    });
  }

  undoPass(userId: string, { person }: Seen, now: Date): Promise<void> {
    return this.between(userId, person, async (tx) => {
      await tx
        .update(look)
        .set({ passed: false })
        .where(and(from(person, userId), live(now)));
      await tx
        .delete(dismissal)
        .where(and(eq(dismissal.viewer, userId), eq(dismissal.person, person)));
    });
  }

  dismissed(userId: string, person: string, now: Date): Promise<void> {
    return this.between(userId, person, async (tx) => {
      const [own] = await tx
        .select({ id: look.id })
        .from(look)
        .where(and(from(userId, person), live(now)));
      if (own) return;
      await tx
        .update(look)
        .set({ passed: true })
        .where(and(from(person, userId), live(now)));
    });
  }

  undoDismissed(userId: string, person: string): Promise<void> {
    return this.between(userId, person, async (tx) => {
      await tx.update(look).set({ passed: false }).where(from(person, userId));
    });
  }

  async withdraw(userId: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId}, 0))`);
      // Those who looked at them keep reading the same until their four days end.
      await tx.update(look).set({ passed: true }).where(eq(look.recipient, userId));
      await tx.update(look).set({ arrivesAt: null }).where(eq(look.sender, userId));
    });
  }

  async see(userId: string, id: string): Promise<void> {
    await this.db
      .update(mutual)
      .set({
        seenA: sql`${mutual.seenA} or ${mutual.personA} = ${userId}`,
        seenB: sql`${mutual.seenB} or ${mutual.personB} = ${userId}`,
      })
      .where(eq(mutual.id, id));
  }

  waiting(now: Date): Promise<Waiting[]> {
    return this.db
      .select({
        id: look.id,
        sender: look.sender,
        recipient: look.recipient,
        sentAt: look.sentAt,
      })
      .from(look)
      .where(
        and(
          gt(look.arrivesAt, now),
          gt(look.sentAt, ago(now, DAY_MS)),
          sql`${look.arrivesAt} < ${look.sentAt} + interval '24 hours'`,
        ),
      );
  }

  async hold(looks: { id: string; until: Date }[], now: Date): Promise<void> {
    if (looks.length === 0) return;
    const held = JSON.stringify(looks.map(({ id, until }) => ({ id, until: until.toISOString() })));
    await this.db.execute(sql`
      update ${look} set arrives_at = held.until
      from jsonb_to_recordset(${held}::jsonb) as held (id uuid, until timestamptz)
      where ${look.id} = held.id and ${look.arrivesAt} > ${now.toISOString()}`);
  }

  async crossed(now: Date): Promise<[string, string][]> {
    const rows = await this.db
      .select({ a: look.sender, b: look.recipient })
      .from(look)
      .innerJoin(back, and(eq(back.sender, look.recipient), eq(back.recipient, look.sender)))
      .where(
        and(
          sql`${look.sender} collate "C" < ${look.recipient} collate "C"`,
          crossing(look, now),
          crossing(back, now),
        ),
      );
    return rows.map(({ a, b }) => [a, b]);
  }

  meet([a, b]: [string, string], now: Date): Promise<void> {
    return this.between(a, b, (tx) => this.cross(tx, a, b, now));
  }

  async forgetExpired(now: Date): Promise<void> {
    await this.db.delete(lookSpent).where(lte(lookSpent.spentAt, ago(now, DAY_MS)));
    await this.db.delete(look).where(lte(look.sentAt, ago(now, LOOK.againMs)));
    // What was made of it is erased as well: only who, whom and when remain. Not while it still holds back a look.
    await this.db
      .update(look)
      .set({ arrivesAt: null, passed: false })
      .where(
        and(
          lte(look.sentAt, ago(now, LOOK.sentMs)),
          or(isNotNull(look.arrivesAt), eq(look.passed, true)),
          sql`not exists (
            select 1 from ${look} ${sql.raw('"back"')}
            where ${back.sender} = ${look.recipient} and ${back.recipient} = ${look.sender}
              and ${back.arrivesAt} is not null
              and ${back.sentAt} > ${ago(now, LOOK.sentMs).toISOString()}
          )`,
        ),
      );
  }

  private spentBy(db: Queries, userId: string, now: Date): Promise<Date[]> {
    return db
      .select({ at: lookSpent.spentAt })
      .from(lookSpent)
      .where(and(eq(lookSpent.person, userId), gt(lookSpent.spentAt, ago(now, DAY_MS))))
      .then((rows) => rows.map(({ at }) => at));
  }

  private pairs(db: Queries, userId: string, more: SQL | undefined) {
    return db
      .select({
        id: mutual.id,
        person: sql<string>`case when ${mutual.personA} = ${userId}
          then ${mutual.personB} else ${mutual.personA} end`,
        new: sql<boolean>`not case when ${mutual.personA} = ${userId}
          then ${mutual.seenA} else ${mutual.seenB} end`,
      })
      .from(mutual)
      .where(and(or(eq(mutual.personA, userId), eq(mutual.personB, userId)), more))
      .$dynamic();
  }

  /** Both looks have arrived and neither has been let pass: nobody has to accept anything. */
  private async cross(tx: Queries, a: string, b: string, now: Date): Promise<void> {
    const looks = await tx
      .select({ id: look.id })
      .from(look)
      .where(and(or(from(a, b), from(b, a)), crossing(look, now)));
    if (looks.length === 2) await this.join(tx, a, b);
  }

  private async join(tx: Queries, a: string, b: string, seenBy?: string): Promise<void> {
    // First the looks: a block at the same time waits here, and then finds the pair (0011_look-block.sql). If the block
    // came before, it has taken them away.
    const over = await tx
      .update(look)
      .set({ arrivesAt: null })
      .where(or(from(a, b), from(b, a)))
      .returning({ id: look.id });
    if (over.length === 0) return;
    const [personA, personB] = ordered(a, b);
    await tx
      .insert(mutual)
      .values({ personA, personB, seenA: personA === seenBy, seenB: personB === seenBy })
      .onConflictDoNothing();
  }

  /** One change at a time for each of the two, always in the same order, as in `coincidence`. */
  private between<T>(a: string, b: string, change: (tx: Queries) => Promise<T>): Promise<T> {
    return this.db.transaction(async (tx) => {
      const both = JSON.stringify([a, b]);
      await tx.execute(sql`
        select pg_advisory_xact_lock(key) from (
          select distinct hashtextextended(id, 0) as key
          from jsonb_array_elements_text(${both}::jsonb) id order by key
        ) keys`);
      return change(tx);
    });
  }
}

const next = (after?: string) => (after ? gt(look.id, after) : undefined);

/**
 * For four days since it was sent, and not only the three to answer it: if an expired one did not cross, whoever sent it
 * would learn that it was never answered.
 */
const crossing = (table: typeof look | typeof back, now: Date) =>
  and(lte(table.arrivesAt, now), gt(table.sentAt, ago(now, LOOK.sentMs)), eq(table.passed, false));
