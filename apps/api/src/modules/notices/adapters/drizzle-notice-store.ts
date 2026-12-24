import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gt, inArray, isNotNull, isNull, lte, ne, or, sql } from 'drizzle-orm';
import type { Database } from '../../../db/database';
import { DATABASE } from '../../../db/database.module';
import { ageCheck, coincidence, notice, noticeSetting } from '../../../db/schema';
import { restricted } from '../../identity/standing';
import type { Next, NoticeStore, Taken } from '../application/ports';
import type { Kind, Settings } from '../domain/notice';

const LEASE_MS = 60_000;
const EVERYTHING: Settings = { looks: true, messages: true, coincidences: true };

const at = (date: Date) => sql`${date.toISOString()}::timestamptz`;
const same = ({ person, kind, about }: Pick<Taken, 'person' | 'kind' | 'about'>) =>
  and(eq(notice.person, person), eq(notice.kind, kind), eq(notice.about, about));

@Injectable()
export class DrizzleNoticeStore implements NoticeStore {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async settings(person: string): Promise<Settings> {
    const [own] = await this.db
      .select({
        looks: noticeSetting.looks,
        messages: noticeSetting.messages,
        coincidences: noticeSetting.coincidences,
      })
      .from(noticeSetting)
      .where(eq(noticeSetting.person, person));
    return own ?? EVERYTHING;
  }

  async saveSettings(person: string, settings: Settings): Promise<void> {
    await this.db
      .insert(noticeSetting)
      .values({ person, ...settings })
      .onConflictDoUpdate({ target: noticeSetting.person, set: settings });
  }

  async take(now: Date, limit: number): Promise<Taken[]> {
    await this.db.delete(notice).where(lte(notice.expiresAt, now));
    const lease = new Date(now.getTime() + LEASE_MS);
    const { rows } = await this.db.execute<{
      person: string;
      kind: Kind;
      about: string;
      expires_at: string;
      tries: number;
    }>(sql`
      update notice set due_at = ${at(lease)}, tries = notice.tries + 1
      from (
        select person, kind, about from notice where due_at <= ${at(now)}
        order by due_at limit ${limit} for update skip locked
      ) mine
      where notice.person = mine.person and notice.kind = mine.kind and notice.about = mine.about
      returning notice.person, notice.kind, notice.about, notice.expires_at, notice.tries - 1 as tries`);
    return rows.map(({ expires_at, ...row }) => ({
      ...row,
      expiresAt: new Date(expires_at),
      lease,
    }));
  }

  async settle(taken: Taken, next: Next): Promise<void> {
    const mine = and(same(taken), eq(notice.dueAt, taken.lease));
    if (next === 'over') await this.db.delete(notice).where(mine);
    else if (next === 'told') await this.db.update(notice).set({ dueAt: null }).where(mine);
    else {
      await this.db
        .update(notice)
        .set({ dueAt: next.again, ...(next.failed ? {} : { tries: 0 }) })
        .where(mine);
    }
  }

  async seen(person: string, kinds: Kind[], abouts: string[]) {
    if (abouts.length === 0) return [];
    const gone = await this.db
      .delete(notice)
      .where(
        and(
          eq(notice.person, person),
          inArray(notice.kind, kinds),
          inArray(notice.about, abouts),
          // One that came while they were reading is still to be told: whether it is read is asked then.
          or(ne(notice.kind, 'message'), isNull(notice.dueAt)),
        ),
      )
      .returning();
    return gone.filter(({ dueAt }) => dueAt === null);
  }

  async coincidences(now: Date): Promise<{ id: string; pair: [string, string] }[]> {
    const rows = await this.db
      .selectDistinct({
        id: coincidence.id,
        personA: coincidence.personA,
        personB: coincidence.personB,
      })
      .from(notice)
      .innerJoin(coincidence, eq(sql`${coincidence.id}::text`, notice.about))
      .where(
        and(
          eq(notice.kind, 'coincidence'),
          isNotNull(notice.dueAt),
          gt(coincidence.expiresAt, now),
        ),
      );
    return rows.map(({ id, personA, personB }) => ({ id, pair: [personA, personB] }));
  }

  async hold(ids: string[], until: Date): Promise<void> {
    if (ids.length === 0) return;
    await this.db
      .update(notice)
      .set({
        dueAt: sql`greatest(${notice.dueAt}, ${at(until)})`,
        expiresAt: sql`(select expires_at from coincidence where id::text = ${notice.about})`,
        tries: 0,
      })
      .where(
        and(
          eq(notice.kind, 'coincidence'),
          inArray(notice.about, ids),
          isNotNull(notice.dueAt),
          sql`exists (select 1 from coincidence where id::text = ${notice.about})`,
        ),
      );
  }

  async tellCoincidence(person: string, now: Date, since: Date): Promise<boolean> {
    const told = await this.db
      .insert(noticeSetting)
      .values({ person, coincidenceToldAt: now })
      .onConflictDoUpdate({
        target: noticeSetting.person,
        set: { coincidenceToldAt: now },
        setWhere: sql`${noticeSetting.coincidenceToldAt} is null or ${noticeSetting.coincidenceToldAt} <= ${at(since)}`,
      })
      .returning({ person: noticeSetting.person });
    return told.length > 0;
  }

  async coincidenceNotTold(person: string): Promise<void> {
    await this.db
      .update(noticeSetting)
      .set({ coincidenceToldAt: null })
      .where(eq(noticeSetting.person, person));
  }

  async coincidencesTold(person: string, now: Date): Promise<void> {
    await this.db
      .update(notice)
      .set({ dueAt: null })
      .where(
        and(
          eq(notice.person, person),
          eq(notice.kind, 'coincidence'),
          // Those whose time had come, taken or not: the rest are still together with someone.
          sql`(${notice.dueAt} <= ${at(now)} or ${notice.tries} > 0)`,
        ),
      );
  }

  async stillHasToProveAge(person: string, now: Date): Promise<boolean> {
    const asked = await this.db
      .select({ person: ageCheck.person })
      .from(ageCheck)
      .where(
        and(eq(ageCheck.person, person), eq(ageCheck.state, 'asked'), gt(ageCheck.expiresAt, now)),
      );
    return asked.length > 0;
  }

  async inGoodStanding(person: string): Promise<boolean> {
    return (await restricted(this.db, [person])).size === 0;
  }
}
