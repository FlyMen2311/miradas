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
      'apart',
      'apple_token',
      'block',
      'blocked_identity',
      'coincidence',
      'dismissal',
      'ended_chat',
      'look',
      'look_spent',
      'message',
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

  it('end a contact by any path with the same hidden copy for who stays', async () => {
    await migrateDatabase(postgres.url);
    const pool = new Pool({ connectionString: postgres.url });
    const copies = async () =>
      (
        await pool.query(
          `select keeper, person, person_hash, name, messages,
             extract(epoch from ends_at - now()) between 604700 and 604800 as week from ended_chat`,
        )
      ).rows;
    const ends = {
      undo: `select end_contact('d', 'C')`,
      block: `insert into block (blocker, blocked, blocked_hash) values ('d', 'C', 'hash C')`,
      delete: `delete from "user" where id = 'd'`,
    };
    for (const end of Object.values(ends)) {
      await pool.query(
        `insert into "user" (id, name, email) values ('C', '', 'c@x.test'), ('d', '', 'd@x.test')`,
      );
      await pool.query(
        `insert into profile (user_id, birth_date, name) values ('d', '1990-01-01', 'Dana')`,
      );
      const { rows } = await pool.query(
        `insert into mutual (person_a, person_b, hash_a, hash_b) values ('C', 'd', 'hash C', 'hash d') returning id`,
      );
      await pool.query(
        `insert into message (id, mutual, number, sender, body, sent_at)
         select gen_random_uuid(), $1, n, case when n % 2 = 0 then 'C' else 'd' end, 'm' || n, now()
         from generate_series(1, 51) n`,
        [rows[0].id],
      );

      await pool.query(end);

      const [copy, ...more] = await copies();
      expect(more).toEqual([]);
      const { messages, ...rest } = copy;
      expect(rest).toEqual({
        keeper: 'C',
        person: 'd',
        person_hash: 'hash d',
        name: 'Dana',
        week: true,
      });
      expect(messages).toHaveLength(50);
      expect(messages[0]).toMatchObject({ reported: false, text: 'm2' });
      expect(messages[49]).toMatchObject({ reported: true, text: 'm51' });
      const left = await pool.query(
        'select (select count(*) from mutual)::int + (select count(*) from message)::int as rows',
      );
      expect(left.rows).toEqual([{ rows: 0 }]);
      // What someone keeps goes with their own account.
      await pool.query(`delete from "user" where id in ('C', 'd')`);
      expect(await copies()).toEqual([]);
    }
    await pool.end();
  });

  it('keep no copy of a contact that never wrote', async () => {
    await migrateDatabase(postgres.url);
    const pool = new Pool({ connectionString: postgres.url });
    await pool.query(
      `insert into "user" (id, name, email) values ('e', '', 'e@x.test'), ('f', '', 'f@x.test')`,
    );
    await pool.query(`insert into mutual (person_a, person_b) values ('e', 'f')`);
    await pool.query(`delete from "user" where id = 'e'`);
    const { rows } = await pool.query('select count(*)::int as copies from ended_chat');
    expect(rows).toEqual([{ copies: 0 }]);
    await pool.end();
  });
});
