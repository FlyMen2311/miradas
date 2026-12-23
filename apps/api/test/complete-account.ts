import type { Pool } from 'pg';

/** Gives an account every answer and a photo's row, without going through the sign-up again. */
export async function completeAccount(db: Pool, userId: string): Promise<void> {
  await db.query(
    `insert into profile (user_id, name, birth_date, gender) values ($1, 'Julia', '1990-05-03', 'woman')
     on conflict (user_id) do update set name = excluded.name, birth_date = excluded.birth_date, gender = excluded.gender`,
    [userId],
  );
  await db.query(
    `insert into preference (user_id, seeks, age_min, age_max) values ($1, '{man}', 25, 45)`,
    [userId],
  );
  await db.query(
    `insert into photo (user_id, object_key, width, height, bytes) values ($1, $2, 1, 1, 1)`,
    [userId, `test-${userId}`],
  );
}
