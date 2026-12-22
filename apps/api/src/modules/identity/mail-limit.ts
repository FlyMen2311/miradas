import { eq, inArray, sql } from 'drizzle-orm';
import type { Clock } from '../../clock';
import type { Database } from '../../db/database';
import { rateLimit } from '../../db/schema';
import { fingerprint } from './fingerprint';

/** One code a minute and five an hour for each address, whoever asks (research D4, FR-013). */
const MAIL_WINDOWS = [
  { name: 'mail-gap', milliseconds: 60_000, sends: 1 },
  { name: 'mail-hour', milliseconds: 3_600_000, sends: 5 },
];

type Window = { name: string; milliseconds: number; sends: number };

export const takeMailSend = (db: Database, key: string, email: string, clock: Clock) =>
  take(db, key, email, MAIL_WINDOWS, clock);

/** Takes back the last one counted, because the mail could not be sent. */
export async function giveBackMailSend(db: Database, key: string, email: string): Promise<void> {
  const who = fingerprint(key, email);
  const ids = MAIL_WINDOWS.map(({ name }) => `${name}:${who}`);
  await db
    .update(rateLimit)
    .set({ count: sql`greatest(${rateLimit.count} - 1, 0)` })
    .where(inArray(rateLimit.key, ids));
}

/**
 * Counts one more for `whom` and returns 0, or returns the seconds to wait without counting it. Only a fingerprint of
 * `whom` is stored.
 */
export async function take(
  db: Database,
  key: string,
  whom: string,
  windows: Window[],
  clock: Clock,
): Promise<number> {
  const who = fingerprint(key, whom);
  return db.transaction(async (tx) => {
    // Two requests for one address wait for each other instead of both passing.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${who}))`);
    const now = clock().getTime();
    const counters = [];
    let wait = 0;
    for (const window of windows) {
      const id = `${window.name}:${who}`;
      const [row] = await tx.select().from(rateLimit).where(eq(rateLimit.key, id));
      // lastRequest is when the current window started.
      const open = row !== undefined && now - row.lastRequest < window.milliseconds;
      if (open && row.count >= window.sends) {
        wait = Math.max(wait, Math.ceil((row.lastRequest + window.milliseconds - now) / 1000));
      }
      counters.push({
        id,
        key: id,
        count: open ? row.count + 1 : 1,
        lastRequest: open ? row.lastRequest : now,
      });
    }
    if (wait > 0) return wait;
    for (const counter of counters) {
      await tx
        .insert(rateLimit)
        .values(counter)
        .onConflictDoUpdate({
          target: rateLimit.key,
          set: { count: counter.count, lastRequest: counter.lastRequest },
        });
    }
    return 0;
  });
}
