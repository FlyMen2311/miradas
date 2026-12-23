import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  asc,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  lt,
  lte,
  or,
  type SQL,
  sql,
} from 'drizzle-orm';
import { CONFIG, type Config } from '../../../config/env';
import type { Database } from '../../../db/database';
import { DATABASE } from '../../../db/database.module';
import { apart, endedChat, look, message, mutual, report, user } from '../../../db/schema';
import { fingerprint } from '../../identity/fingerprint';
import { shouldBeCovered } from '../../moderation/domain/words';
import type { Chat, ChatStore, Ended, Sent, Which } from '../application/ports';
import { type Place, placeOf } from '../domain/chat-place';
import { type Message, mustWaitForAnswer, PER_MINUTE, secondsToWait } from '../domain/message';

type Queries = Pick<Database, 'select' | 'insert' | 'update' | 'delete' | 'execute'>;
type Row = typeof message.$inferSelect;

const YEAR_MS = 365 * 24 * 60 * 60_000;

const ofOne = (userId: string) => or(eq(mutual.personA, userId), eq(mutual.personB, userId));

const seenBy = (userId: string, { id, number, sender, body, sentAt }: Row): Message => ({
  id,
  number,
  mine: sender === userId,
  text: body,
  sentAt,
  ...(sender !== userId && shouldBeCovered(body) ? { covered: true as const } : {}),
});

@Injectable()
export class DrizzleChatStore implements ChatStore {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  chats(userId: string, limit: number, after?: Place): Promise<Chat[]> {
    return this.list(userId, limit, after && beyond(after));
  }

  async find(userId: string, id: string): Promise<Chat | null> {
    const [chat] = await this.list(userId, 1, eq(mutual.id, id));
    return chat ?? null;
  }

  async messages(userId: string, chat: string, { before, after }: Which, limit: number) {
    const onwards = after !== undefined;
    const rows = await this.db
      .select()
      .from(message)
      .where(
        and(
          eq(message.mutual, chat),
          onwards ? gt(message.number, after) : undefined,
          before === undefined ? undefined : lt(message.number, before),
        ),
      )
      .orderBy(onwards ? asc(message.number) : desc(message.number))
      .limit(limit);
    return (onwards ? rows : rows.reverse()).map((row) => seenBy(userId, row));
  }

  send(userId: string, chat: string, id: string, text: string, now: Date): Promise<Sent> {
    return this.db.transaction(async (tx) => {
      // One at a time for each person, so that two phones do not get past the limits; then the pair, which also gives
      // the number. Whoever ends the chat takes the pair too: this message is in it before, or never.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId}, 0))`);
      const [pair] = await tx
        .select()
        .from(mutual)
        .where(and(eq(mutual.id, chat), ofOne(userId)))
        .for('update');
      if (!pair) return 'gone';
      const person = pair.personA === userId ? pair.personB : pair.personA;

      const [before] = await tx.select().from(message).where(eq(message.id, id));
      if (before) {
        const same = before.mutual === chat && before.sender === userId && before.body === text;
        return same ? { message: seenBy(userId, before), person } : 'gone';
      }

      const refused = await this.refusal(tx, userId, chat, now);
      if (refused) return refused;
      if (!pair.hashA || !pair.hashB) await this.keepHashes(tx, pair);
      const [row] = await tx
        .insert(message)
        .values({
          id,
          mutual: chat,
          number: sql`(select coalesce(max(number), 0) + 1 from ${message} where mutual = ${chat})`,
          sender: userId,
          body: text,
          sentAt: now,
        })
        .onConflictDoNothing({ target: message.id })
        .returning();
      return row ? { message: seenBy(userId, row), person } : 'gone';
    });
  }

  async read(userId: string, chat: string, number: number): Promise<void> {
    const last = sql`(select coalesce(max(${message.number}), 0) from ${message} where ${message.mutual} = ${mutual.id})`;
    const higher = (own: typeof mutual.readA | typeof mutual.readB) =>
      sql`greatest(${own}, least(${number}::bigint, ${last}))`;
    await this.db
      .update(mutual)
      .set({
        readA: sql`case when ${mutual.personA} = ${userId} then ${higher(mutual.readA)} else ${mutual.readA} end`,
        readB: sql`case when ${mutual.personB} = ${userId} then ${higher(mutual.readB)} else ${mutual.readB} end`,
      })
      .where(and(eq(mutual.id, chat), ofOne(userId)));
  }

  async end(userId: string, person: string, until: Date): Promise<void> {
    const both = [userId, person].sort((a, b) => (a < b ? -1 : 1)) as [string, string];
    await this.db.transaction(async (tx) => {
      // In the same order as every change of the looks between two.
      await tx.execute(sql`
        select pg_advisory_xact_lock(key) from (
          select distinct hashtextextended(id, 0) as key
          from jsonb_array_elements_text(${JSON.stringify(both)}::jsonb) id order by key
        ) keys`);
      // Held before the pair, as whoever deletes an account does.
      const alive = await tx
        .select({ id: user.id })
        .from(user)
        .where(inArray(user.id, both))
        .orderBy(user.id)
        .for('key share');
      if (alive.length < 2) return;
      const [pair] = await tx
        .select({ id: mutual.id })
        .from(mutual)
        .where(and(eq(mutual.personA, both[0]), eq(mutual.personB, both[1])))
        .for('update');
      // The other one ended it first: what they decided stays as it is.
      if (!pair) return;
      await tx.execute(sql`select end_contact(${userId}, ${person})`);
      await tx.delete(look).where(and(inArray(look.sender, both), inArray(look.recipient, both)));
      await tx
        .insert(apart)
        .values({ personA: both[0], personB: both[1], until })
        .onConflictDoUpdate({ target: [apart.personA, apart.personB], set: { until } });
    });
  }

  async ended(userId: string, now: Date): Promise<Ended[]> {
    const rows = await this.db
      .select({
        id: endedChat.id,
        name: endedChat.name,
        person: endedChat.person,
        hash: endedChat.personHash,
      })
      .from(endedChat)
      .where(and(eq(endedChat.keeper, userId), gt(endedChat.endsAt, now)))
      .orderBy(endedChat.id);
    return rows.map(({ id, name, person, hash }) => ({ id, name, person: { id: person, hash } }));
  }

  async forgetExpired(now: Date): Promise<void> {
    await this.db.delete(endedChat).where(lte(endedChat.endsAt, now));
    await this.db.delete(apart).where(lte(apart.until, now));
    await this.db
      .update(report)
      .set({ messages: null })
      .where(
        and(isNotNull(report.messages), lte(report.createdAt, new Date(now.getTime() - YEAR_MS))),
      );
  }

  private async list(userId: string, limit: number, more: SQL | undefined): Promise<Chat[]> {
    const read = sql<
      number | null
    >`case when ${mutual.personA} = ${userId} then ${mutual.readA} else ${mutual.readB} end`;
    const last = this.db
      .select()
      .from(message)
      .where(eq(message.mutual, mutual.id))
      .orderBy(desc(message.number))
      .limit(1)
      .as('last');
    const rows = await this.db
      .select({
        id: mutual.id,
        person: sql<string>`case when ${mutual.personA} = ${userId} then ${mutual.personB} else ${mutual.personA} end`,
        read,
        unread: sql<number>`(
          select count(*)::int from message other
          where other.mutual = ${mutual.id} and other.sender <> ${userId} and other.number > coalesce(${read}, 0)
        )`,
        last: {
          id: last.id,
          mutual: last.mutual,
          number: last.number,
          sender: last.sender,
          body: last.body,
          sentAt: last.sentAt,
        },
      })
      .from(mutual)
      .leftJoinLateral(last, sql`true`)
      .where(and(ofOne(userId), more))
      .orderBy(sql`${last.sentAt} desc nulls last`, mutual.id)
      .limit(limit);
    return rows.map(({ id, person, read: seen, unread, last: latest }) => ({
      id,
      person,
      place: placeOf(latest ? { id, lastAt: latest.sentAt } : { id }),
      unread,
      opened: seen !== null,
      ...(latest ? { last: seenBy(userId, latest) } : {}),
    }));
  }

  private async refusal(tx: Queries, userId: string, chat: string, now: Date) {
    const recent = await tx
      .select({ at: message.sentAt })
      .from(message)
      .where(eq(message.sender, userId))
      .orderBy(desc(message.sentAt))
      .limit(PER_MINUTE);
    const wait = secondsToWait(
      recent.map(({ at }) => at),
      now,
    );
    if (wait > 0) return { wait };
    const [written] = await tx
      .select({
        mine: sql<number>`(count(*) filter (where ${message.sender} = ${userId}))::int`,
        theirs: sql<number>`(count(*) filter (where ${message.sender} <> ${userId}))::int`,
      })
      .from(message)
      .where(eq(message.mutual, chat));
    return written && mustWaitForAnswer(written) ? ('unanswered' as const) : null;
  }

  /** The database does not know the key, and by the time an account is deleted it is late to ask for them. */
  private async keepHashes(tx: Queries, pair: typeof mutual.$inferSelect): Promise<void> {
    const people = await tx
      .select({ id: user.id, email: user.email })
      .from(user)
      .where(inArray(user.id, [pair.personA, pair.personB]));
    const hash = (person: string) => {
      const found = people.find(({ id }) => id === person);
      return found && fingerprint(this.config.IDENTITY_HASH_KEY, found.email);
    };
    await tx
      .update(mutual)
      .set({ hashA: hash(pair.personA), hashB: hash(pair.personB) })
      .where(eq(mutual.id, pair.id));
  }
}

/** What comes after a place: the latest first, and those with no messages at the end. */
function beyond({ id, lastAt }: Place): SQL {
  const at = sql`"last"."sent_at"`;
  if (!lastAt) return sql`(${at} is null and ${mutual.id} > ${id})`;
  const iso = lastAt.toISOString();
  return sql`(${at} < ${iso} or (${at} = ${iso} and ${mutual.id} > ${id}) or ${at} is null)`;
}
