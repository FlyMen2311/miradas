import { resolve } from 'node:path';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import * as schema from './schema';

export type Database = NodePgDatabase<typeof schema>;

/** The same folder from src/db and from dist/db. */
const MIGRATIONS = resolve(__dirname, '../../drizzle');

export function openDatabase(pool: Pool): Database {
  return drizzle(pool, { schema });
}

/** Applies the migrations not applied yet; the server does it before listening. */
export async function migrateDatabase(url: string): Promise<void> {
  const pool = new Pool({ connectionString: url, max: 1 });
  try {
    await migrate(openDatabase(pool), { migrationsFolder: MIGRATIONS });
  } finally {
    await pool.end();
  }
}
