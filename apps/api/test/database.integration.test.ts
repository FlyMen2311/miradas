import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { migrateDatabase } from '../src/db/database';
import { startPostgres } from './services';

describe('migrations on a real PostgreSQL', () => {
  let postgres: Awaited<ReturnType<typeof startPostgres>>;

  beforeAll(async () => {
    postgres = await startPostgres();
  });

  afterAll(async () => {
    await postgres?.stop();
  });

  it('create the tables, and applying them again changes nothing', async () => {
    await migrateDatabase(postgres.url);
    await migrateDatabase(postgres.url);
    const pool = new Pool({ connectionString: postgres.url });
    const { rows } = await pool.query(
      "select table_name from information_schema.tables where table_schema = 'public' order by 1",
    );
    await pool.end();
    expect(rows.map((row) => row.table_name)).toEqual([
      'account',
      'apple_token',
      'blocked_identity',
      'pending_apple_revocation',
      'pending_object_deletion',
      'photo',
      'preference',
      'profile',
      'rate_limit',
      'session',
      'user',
      'verification',
    ]);
  });
});
