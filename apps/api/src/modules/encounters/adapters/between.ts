import { sql } from 'drizzle-orm';
import type { Database } from '../../../db/database';

export type Queries = Pick<Database, 'select' | 'insert' | 'update' | 'delete' | 'execute'>;

export const ordered = (a: string, b: string): [string, string] => (a < b ? [a, b] : [b, a]);

/** One change at a time for each of the two, always in the same order, as in `coincidence`. */
export function between<T>(
  db: Database,
  a: string,
  b: string,
  change: (tx: Queries) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => {
    const both = JSON.stringify([a, b]);
    await tx.execute(sql`
      select pg_advisory_xact_lock(key) from (
        select distinct hashtextextended(id, 0) as key
        from jsonb_array_elements_text(${both}::jsonb) id order by key
      ) keys`);
    return change(tx);
  });
}
