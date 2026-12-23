import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Pool } from 'pg';
import sharp from 'sharp';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { migrateDatabase } from '../src/db/database';
import { testConfig } from './config';
import { startMailbox, startPhotoStore, startPostgres } from './services';
import { signInByMail } from './sign-in';

const image = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: { r: 200, g: 120, b: 90 } } });

/** A phone photo: taken sideways, with its place and its owner written inside. */
const phonePhoto = () =>
  image(400, 200)
    .withExif({
      IFD0: { Copyright: 'Pepa Pérez', Make: 'PhoneMaker' },
      IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '40/1 25/1 0/1' },
    })
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toBuffer();

function multipart(file: Buffer, type = 'image/jpeg') {
  const boundary = 'miradas-test';
  const head = `--${boundary}\r\nContent-Disposition: form-data; name="photo"; filename="f.jpg"\r\nContent-Type: ${type}\r\n\r\n`;
  return {
    payload: Buffer.concat([Buffer.from(head), file, Buffer.from(`\r\n--${boundary}--\r\n`)]),
    contentType: `multipart/form-data; boundary=${boundary}`,
  };
}

describe('the photo', () => {
  let postgres: Awaited<ReturnType<typeof startPostgres>>;
  let mailbox: Awaited<ReturnType<typeof startMailbox>>;
  let store: Awaited<ReturnType<typeof startPhotoStore>>;
  let app: NestFastifyApplication;
  let db: Pool;

  beforeAll(async () => {
    [postgres, mailbox, store] = await Promise.all([
      startPostgres(),
      startMailbox(),
      startPhotoStore(),
    ]);
    await migrateDatabase(postgres.url);
    app = await createApp(
      testConfig({
        DATABASE_URL: postgres.url,
        SMTP_URL: mailbox.smtpUrl,
        S3_ENDPOINT: store.endpoint,
      }),
    );
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    db = new Pool({ connectionString: postgres.url });
  });

  afterAll(async () => {
    await db?.end();
    await app?.close();
    await store?.stop();
    await mailbox?.stop();
    await postgres?.stop();
  });

  beforeEach(async () => {
    await db.query('delete from rate_limit');
  });

  const get = (cookie: string) =>
    app.inject({ method: 'GET', url: '/v1/me/photo', headers: { cookie } });
  const put = (cookie: string, file: Buffer, type?: string) => {
    const { payload, contentType } = multipart(file, type);
    return app.inject({
      method: 'PUT',
      url: '/v1/me/photo',
      headers: { cookie, 'content-type': contentType },
      payload,
    });
  };
  async function adult(email: string) {
    const account = await signInByMail(app, mailbox, email);
    await app.inject({
      method: 'PUT',
      url: '/v1/me/birth-date',
      headers: { cookie: account.cookie },
      payload: { birthDate: '1990-05-03' },
    });
    return account;
  }
  const count = async (table: string) =>
    (await db.query(`select count(*)::int as n from ${table}`)).rows[0].n;
  const keyOf = async (userId: string) =>
    (await db.query('select object_key from photo_candidate where person = $1', [userId])).rows[0]
      ?.object_key as string;

  it('is kept upright and without anything the phone wrote in it (SC-004)', async () => {
    const { cookie, userId } = await adult('pepa@example.com');
    const original = await phonePhoto();
    expect((await sharp(original).metadata()).exif).toBeDefined();

    expect((await get(cookie)).statusCode).toBe(404);
    const saved = await put(cookie, original);
    expect(saved.statusCode).toBe(200);
    expect(saved.json()).toMatchObject({ hasPhoto: true });

    const response = await get(cookie);
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toBe('image/jpeg');
    expect(response.headers['cache-control']).toContain('no-store');
    const stored = response.rawPayload;
    const metadata = await sharp(stored).metadata();
    expect([metadata.width, metadata.height]).toEqual([200, 400]);
    expect([
      metadata.exif,
      metadata.xmp,
      metadata.icc,
      metadata.iptc,
      metadata.orientation,
    ]).toEqual([undefined, undefined, undefined, undefined, undefined]);
    for (const word of ['Pepa', 'PhoneMaker', 'GPS']) {
      expect(stored.includes(word), word).toBe(false);
    }
    // Nothing in the name of the object says whose it is.
    const key = await keyOf(userId);
    expect(key).not.toContain(userId);
    expect(key).toMatch(/^[0-9a-f-]{36}\.jpg$/);
    expect(await count('pending_object_deletion')).toBe(0);
  });

  it('shrinks a large one', async () => {
    const { cookie } = await adult('quim@example.com');
    await put(cookie, await image(4000, 3000).jpeg().toBuffer());
    const metadata = await sharp((await get(cookie)).rawPayload).metadata();
    expect([metadata.width, metadata.height]).toEqual([1600, 1200]);
  });

  it('replaces the previous one and removes it from the store', async () => {
    const { cookie, userId } = await adult('rosa@example.com');
    await put(cookie, await image(100, 100).png().toBuffer(), 'image/png');
    const first = await keyOf(userId);
    await put(cookie, await image(120, 80).webp().toBuffer(), 'image/webp');
    expect(await keyOf(userId)).not.toBe(first);
    expect((await sharp((await get(cookie)).rawPayload).metadata()).width).toBe(120);
    expect(await count('pending_object_deletion')).toBe(0);
    await expect(store.has(first)).resolves.toBe(false);
    await expect(store.has(await keyOf(userId))).resolves.toBe(true);
  });

  it('refuses what is not a photo, whatever it says it is', async () => {
    const { cookie } = await adult('saul@example.com');
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>');
    const gif = await image(10, 10).gif().toBuffer();
    for (const file of [Buffer.from('not an image'), svg, gif, Buffer.alloc(0)]) {
      const response = await put(cookie, file);
      expect(response.statusCode).toBe(415);
      expect(response.json()).toEqual({ code: 'NOT_A_PHOTO' });
    }
    const json = await app.inject({
      method: 'PUT',
      url: '/v1/me/photo',
      headers: { cookie },
      payload: { photo: 'x' },
    });
    expect(json.statusCode).toBe(415);
    expect((await get(cookie)).statusCode).toBe(404);
  });

  it('refuses one that is too big, in bytes or in pixels', async () => {
    const { cookie } = await adult('tere@example.com');
    const heavy = await put(cookie, Buffer.alloc(10 * 1024 * 1024 + 1, 1));
    expect(heavy.statusCode).toBe(413);
    expect(heavy.json()).toEqual({ code: 'PHOTO_TOO_LARGE' });
    // Few bytes, but billions of pixels to unpack.
    const bomb = await sharp({
      create: { width: 9000, height: 9000, channels: 3, background: '#000' },
      limitInputPixels: false,
    })
      .png()
      .toBuffer();
    expect((await put(cookie, bomb, 'image/png')).statusCode).toBe(413);
    expect((await get(cookie)).statusCode).toBe(404);
  });

  it('is shown only to its owner, and asks for a session and an age', async () => {
    const owner = await adult('uxia@example.com');
    await put(owner.cookie, await phonePhoto());
    const other = await adult('vito@example.com');
    expect((await get(other.cookie)).statusCode).toBe(404);
    expect((await get('')).statusCode).toBe(401);
    expect((await put('', await phonePhoto())).statusCode).toBe(401);

    const young = await signInByMail(app, mailbox, 'wen@example.com');
    const early = await put(young.cookie, await phonePhoto());
    expect(early.statusCode).toBe(409);
    expect(early.json()).toEqual({ code: 'BIRTH_DATE_REQUIRED' });
  });

  // The database itself remembers the object, however the row goes: removal of the account included.
  it('is queued for removal from the store when its account goes', async () => {
    const { cookie, userId } = await adult('xabi@example.com');
    await put(cookie, await phonePhoto());
    const key = await keyOf(userId);
    await db.query('delete from "user" where id = $1', [userId]);
    const { rows } = await db.query('select object_key from pending_object_deletion');
    expect(rows).toEqual([{ object_key: key }]);
  });

  it('completes the account when it is the last thing missing', async () => {
    const { cookie, userId } = await adult('yara@example.com');
    const send = (path: string, payload: object) =>
      app.inject({ method: 'PUT', url: `/v1/me${path}`, headers: { cookie }, payload });
    await send('/profile', { name: 'Yara', gender: 'woman' });
    await send('/seeks', { seeks: ['man'], consentVersion: '2026-12-22' });
    await send('/age-range', { min: 20, max: 30 });
    const saved = await put(cookie, await phonePhoto());
    expect(saved.json().complete).toBe(true);
    const { rows } = await db.query('select completed_at from "user" where id = $1', [userId]);
    expect(rows[0].completed_at).not.toBeNull();
  });
});
