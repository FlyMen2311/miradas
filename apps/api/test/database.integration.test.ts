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
      'block',
      'blocked_identity',
      'coincidence',
      'dismissal',
      'look',
      'look_spent',
      'mutual',
      'pending_apple_revocation',
      'pending_object_deletion',
      'photo',
      'preference',
      'profile',
      'rate_limit',
      'report',
      'session',
      'user',
      'verification',
    ]);
  });

  it('keep a block and a report for a year once the account is gone, and nothing else about it', async () => {
    await migrateDatabase(postgres.url);
    const pool = new Pool({ connectionString: postgres.url });
    // Upper and lower case: PostgreSQL's own order would put «a» before «B».
    await pool.query(
      `insert into "user" (id, name, email) values ('B', '', 'b@x.test'), ('a', '', 'a@x.test')`,
    );
    await pool.query(
      `insert into coincidence (person_a, person_b, expires_at) values ('B', 'a', now())`,
    );
    await pool.query(`insert into dismissal values ('a', 'B', now())`);
    await pool.query(
      `insert into block (blocker, blocked, blocked_hash) values ('a', 'B', 'hash')`,
    );
    await pool.query(
      `insert into report (reporter, reported, reported_hash, reason) values ('a', 'B', 'hash', 'other')`,
    );

    await pool.query(`delete from "user" where id = 'B'`);

    const year = `extract(day from expires_at - now()) between 363 and 366 as year`;
    const blocks = await pool.query(`select blocker, blocked, blocked_hash, ${year} from block`);
    expect(blocks.rows).toEqual([
      { blocker: 'a', blocked: null, blocked_hash: 'hash', year: true },
    ]);
    const reports = await pool.query(`select reporter, reported, ${year} from report`);
    expect(reports.rows).toEqual([{ reporter: 'a', reported: null, year: true }]);
    const rest = await pool.query(
      'select (select count(*) from coincidence)::int + (select count(*) from dismissal)::int as rows',
    );
    expect(rest.rows).toEqual([{ rows: 0 }]);

    await pool.query(`delete from "user" where id = 'a'`);
    const kept = await pool.query(
      'select (select count(*) from block)::int as blocks, (select count(*) from report)::int as reports',
    );
    expect(kept.rows).toEqual([{ blocks: 0, reports: 1 }]);
    await pool.end();
  });
});
