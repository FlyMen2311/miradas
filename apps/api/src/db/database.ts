import { resolve } from 'node:path';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Client, type Pool } from 'pg';
import * as schema from './schema';

export type Database = NodePgDatabase<typeof schema>;

/** The same folder from src/db and from dist/db. */
const MIGRATIONS = resolve(__dirname, '../../drizzle');

export function openDatabase(pool: Pool | Client): Database {
  return drizzle(pool, { schema });
}

/** Any number, the same in every copy of the API; the daily cleanup has its own. */
const MIGRATION_LOCK = 7_002_001;

/**
 * Applies the migrations not applied yet; the server does it before listening. Copies that start together take turns: the
 * lock belongs to the connection, and goes with it.
 */
export async function migrateDatabase(url: string): Promise<void> {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    await client.query('select pg_advisory_lock($1)', [MIGRATION_LOCK]);
    await migrate(openDatabase(client), { migrationsFolder: MIGRATIONS });
  } finally {
    await client.end();
  }
}
