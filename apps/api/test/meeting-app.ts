import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Pool } from 'pg';
import { createApp } from '../src/app';
import type { Config } from '../src/config/env';
import { migrateDatabase } from '../src/db/database';
import { PHOTO_STORE, type PhotoStore } from '../src/modules/profile/application/photo-ports';
import { completeAccount } from './complete-account';
import { testConfig } from './config';
import { startMailbox, startPhotoStore, startPostgres, startValkey } from './services';
import { signInByMail } from './sign-in';

export type Account = { cookie: string; userId: string };
export type Card = { id: string; ticket: string; name: string; age: number };
export type Who = Card & { looked?: boolean; new?: boolean; marked?: boolean; again?: boolean };

/** The API with all its services, and people who can already meet. */
export async function startMeetingApp(more: Partial<Config> = {}) {
  const [postgres, mailbox, photos, valkey] = await Promise.all([
    startPostgres(),
    startMailbox(),
    startPhotoStore(),
    startValkey(),
  ]);
  await migrateDatabase(postgres.url);
  const config = testConfig({
    DATABASE_URL: postgres.url,
    SMTP_URL: mailbox.smtpUrl,
    S3_ENDPOINT: photos.endpoint,
    VALKEY_URL: valkey.url,
    ...more,
  });
  const app: NestFastifyApplication = await createApp(config);
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  const db = new Pool({ connectionString: postgres.url });

  const pictures = new Map<string, Buffer>();
  const send = (
    { cookie }: { cookie: string },
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    path: string,
    body?: object,
  ) =>
    app.inject({
      method,
      url: `/v1${path}`,
      headers: { cookie },
      ...(body ? { payload: body } : {}),
    });

  return {
    app,
    config,
    db,
    valkeyUrl: valkey.url,
    send,
    mails: () => mailbox.messages(),
    /** Into the account of that address, new or not, without answering anything. */
    async signIn(email: string): Promise<Account> {
      await db.query('delete from rate_limit');
      return signInByMail(app, mailbox, email);
    },
    async person(email: string, name = 'Julia'): Promise<Account> {
      await db.query('delete from rate_limit');
      const account = await signInByMail(app, mailbox, email);
      await completeAccount(db, account.userId);
      await db.query(`update profile set name = $2, gender = 'non_binary' where user_id = $1`, [
        account.userId,
        name,
      ]);
      await db.query(`update preference set seeks = '{non_binary}' where user_id = $1`, [
        account.userId,
      ]);
      return account;
    },
    /** As if they had just spent a while together, or that many hours ago. */
    async meet(a: { userId: string }, b: { userId: string }, hoursAgo = 0): Promise<string> {
      const pair = [a.userId, b.userId].sort((x, y) => (x < y ? -1 : 1));
      const { rows } = await db.query(
        `insert into coincidence (person_a, person_b, expires_at)
         values ($1, $2, now() + interval '24 hours' - $3 * interval '1 hour')
         on conflict (person_a, person_b) do update set expires_at = excluded.expires_at returning id`,
        [...pair, hoursAgo],
      );
      return rows[0].id;
    },
    /** With the second chance on, or off again, as from the profile. */
    async secondChance(who: Account, on = true): Promise<void> {
      const { statusCode } = await send(who, 'PUT', '/me/profile', { secondChance: on });
      if (statusCode !== 200) throw new Error(`The second chance was not saved: ${statusCode}`);
    },
    /** Listening, for what goes through a real connection. */
    async listen(): Promise<string> {
      await app.listen(0, '127.0.0.1');
      return app.getUrl();
    },
    /** As if they had looked at each other: the identifier of the pair and of its chat. */
    async join(a: { userId: string }, b: { userId: string }): Promise<string> {
      const pair = [a.userId, b.userId].sort((x, y) => (x < y ? -1 : 1));
      const { rows } = await db.query(
        'insert into mutual (person_a, person_b) values ($1, $2) returning id',
        pair,
      );
      return rows[0].id;
    },
    async cards(account: Account): Promise<Card[]> {
      return (await send(account, 'GET', '/nearby')).json().people;
    },
    /** A photo in memory: the real store refuses requests from another time, and these tests travel days. */
    photo({ userId }: Account): void {
      pictures.set(`test-${userId}`, Buffer.from(userId));
      app.get<PhotoStore>(PHOTO_STORE, { strict: false }).get = async (key) =>
        pictures.get(key) ?? null;
    },
    /** «Miradas»: the people of one of its three lists. */
    async looks(account: Account, list: 'received' | 'sent' | 'mutual'): Promise<Who[]> {
      return (await send(account, 'GET', `/looks/${list}`)).json().people;
    },
    async stop() {
      await db.end();
      await app.close();
      await Promise.all([valkey.stop(), photos.stop(), mailbox.stop(), postgres.stop()]);
    },
  };
}
