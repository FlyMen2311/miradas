import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { migrateDatabase, openDatabase } from '../src/db/database';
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
      'age_check',
      'apart',
      'appeal',
      'apple_token',
      'block',
      'blocked_identity',
      'coincidence',
      'dismissal',
      'ended_chat',
      'kept_evidence',
      'look',
      'look_spent',
      'mark',
      'measure',
      'message',
      'moderation_log',
      'moderation_session',
      'moderator',
      'mutual',
      'notice',
      'notice_setting',
      'pending_apple_revocation',
      'pending_object_deletion',
      'phone',
      'photo',
      'photo_candidate',
      'preference',
      'profile',
      'rate_limit',
      'report',
      'restriction',
      'reunion',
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

  it('erase the marks by any path that ends them, and with them what was about to be told', async () => {
    await migrateDatabase(postgres.url);
    const pool = new Pool({ connectionString: postgres.url });
    const left = async () =>
      (
        await pool.query(
          `select coalesce((select string_agg(marker || person, ' ' order by marker collate "C") from mark), '') as marks,
             (select count(*) from reunion)::int as reunions`,
        )
      ).rows[0];
    const ends: [string, string][] = [
      [`update profile set second_chance = false where user_id = 'g'`, 'Hg'],
      [`insert into dismissal values ('g', 'H', now())`, 'Hg'],
      [`update dismissal set until = now() where viewer = 'H'`, 'gH'],
      [`insert into block (blocker, blocked, blocked_hash) values ('g', 'H', 'h')`, ''],
      [`insert into mutual (person_a, person_b) values ('H', 'g')`, ''],
      [`delete from mark where marker = 'g'`, 'Hg'],
      [`delete from "user" where id = 'g'`, ''],
      // Nothing that ends a mark.
      [`update profile set second_chance = true, name = 'Gael' where user_id = 'g'`, 'Hg gH'],
    ];
    for (const [end, marks] of ends) {
      await pool.query(
        `insert into "user" (id, name, email) values ('g', '', 'g@x.test'), ('H', '', 'h@x.test')`,
      );
      await pool.query(
        `insert into profile (user_id, birth_date, second_chance) values ('g', '1990-01-01', true), ('H', '1990-01-01', true)`,
      );
      await pool.query(`insert into dismissal values ('H', 'g', now())`);
      await pool.query(
        `insert into mark (marker, person, expires_at) values ('g', 'H', now()), ('H', 'g', now())`,
      );
      await pool.query(`insert into reunion values ('H', 'g', now(), now())`);

      await pool.query(end);

      expect([end, await left()]).toEqual([end, { marks, reunions: marks === 'Hg gH' ? 1 : 0 }]);
      await pool.query(`delete from "user" where id in ('g', 'H')`);
    }
    await pool.end();
  });

  it('queue the images that prove an age as soon as they are not needed', async () => {
    await migrateDatabase(postgres.url);
    const pool = new Pool({ connectionString: postgres.url });
    const ends = [
      [
        `update age_check set state = 'proved', document_key = null, selfie_key = null, expires_at = null`,
        'd1 s1',
      ],
      [`update age_check set document_key = 'd2'`, 'd1'],
      [`delete from age_check`, 'd1 s1'],
      [`delete from "user" where id = 'k'`, 'd1 s1'],
      [`update age_check set expires_at = now()`, ''],
    ];
    for (const [end, queued] of ends) {
      await pool.query(`insert into "user" (id, name, email) values ('k', '', 'k@x.test')`);
      await pool.query(`insert into age_check values ('k', 'sent', 'd1', 's1', now())`);
      await pool.query('delete from pending_object_deletion');

      await pool.query(end ?? '');

      const { rows } = await pool.query(
        'select object_key from pending_object_deletion order by 1',
      );
      expect([end, rows.map((row) => row.object_key).join(' ')]).toEqual([end, queued]);
      await pool.query(`delete from "user" where id = 'k'`);
    }
    await pool.end();
  });

  it('keep the notes of moderation as they were written, and evidence until it is handed over', async () => {
    await migrateDatabase(postgres.url);
    const pool = new Pool({ connectionString: postgres.url });
    await pool.query(`insert into moderation_log (moderator, did) values ('m', 'opened')`);
    await expect(pool.query(`update moderation_log set moderator = 'n'`)).rejects.toThrow();
    await expect(pool.query('delete from moderation_log')).rejects.toThrow();
    await pool.query(
      `insert into moderation_log (moderator, did, created_at) values ('old', 'opened', now() - interval '366 days')`,
    );
    await pool.query(`delete from moderation_log where moderator = 'old'`);

    await pool.query(
      `insert into kept_evidence (report, moderator, content) values (gen_random_uuid(), 'm', 'x')`,
    );
    await expect(pool.query('delete from kept_evidence')).rejects.toThrow();
    await pool.query(`update kept_evidence set told_at = now(), reference = 'r'`);
    await pool.query('delete from kept_evidence');
    await pool.end();
  });

  it('keep a measure without an end for a year once the account is gone', async () => {
    await migrateDatabase(postgres.url);
    const pool = new Pool({ connectionString: postgres.url });
    await pool.query(`insert into "user" (id, name, email) values ('z', '', 'z@x.test')`);
    await pool.query(
      `insert into measure (person, person_hash, kind, rule, note) values ('z', 'hz', 'forever', 'harassment', '')`,
    );
    await pool.query(`delete from "user" where id = 'z'`);
    const { rows } = await pool.query(
      `select person, expires_at between now() + interval '364 days' and now() + interval '367 days' as a_year from measure`,
    );
    expect(rows).toEqual([{ person: null, a_year: true }]);
    await pool.end();
  });

  it('puts the photos of before to be checked, and loses none (spec 007, FR-012)', async () => {
    const old = await startPostgres();
    const folder = await mkdtemp(join(tmpdir(), 'drizzle-'));
    const pool = new Pool({ connectionString: old.url });
    try {
      // The migrations as they were before that one.
      await cp(join(__dirname, '../drizzle'), folder, { recursive: true });
      const path = join(folder, 'meta/_journal.json');
      const journal = JSON.parse(await readFile(path, 'utf8'));
      const entries = journal.entries.filter(({ idx }: { idx: number }) => idx < 21);
      expect(journal.entries[21].tag).toBe('0021_photo-candidate');
      await writeFile(path, JSON.stringify({ ...journal, entries }));
      await migrate(openDatabase(pool), { migrationsFolder: folder });
      await pool.query(
        `insert into "user" (id, name, email, email_verified) values ('u', '', 'u@x.test', true)`,
      );
      await pool.query(
        `insert into photo (user_id, object_key, width, height, bytes) values ('u', 'k.jpg', 1, 2, 3)`,
      );
      await migrateDatabase(old.url);
      const read = async (query: string) => (await pool.query(query)).rows;
      expect(await read('select * from photo')).toEqual([]);
      expect(
        await read('select person, object_key, width, height, bytes, state from photo_candidate'),
      ).toEqual([
        { person: 'u', object_key: 'k.jpg', width: 1, height: 2, bytes: 3, state: 'checking' },
      ]);
      expect(await read('select * from pending_object_deletion')).toEqual([]);
    } finally {
      await pool.end();
      await rm(folder, { recursive: true });
      await old.stop();
    }
  });
});
