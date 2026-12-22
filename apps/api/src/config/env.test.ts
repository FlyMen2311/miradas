import { describe, expect, it } from 'vitest';
import { loadConfig } from './env';

const valid = {
  DATABASE_URL: 'postgres://miradas:secret@127.0.0.1:5442/miradas',
  PORT: '3100',
  AUTH_URL: 'http://127.0.0.1:3100',
  AUTH_SECRET: 'a'.repeat(32),
  IDENTITY_HASH_KEY: 'b'.repeat(32),
  SMTP_URL: 'smtp://127.0.0.1:1035',
  MAIL_FROM: 'Miradas <hola@miradas.test>',
  S3_ENDPOINT: 'http://127.0.0.1:9010',
  S3_ACCESS_KEY: 'miradas',
  S3_SECRET_KEY: 'local-only-password',
  S3_BUCKET: 'miradas-photos',
};

describe('loadConfig', () => {
  it('reads a valid configuration', () => {
    expect(loadConfig(valid)).toEqual({
      ...valid,
      PORT: 3100,
      HOST: '127.0.0.1',
      S3_REGION: 'us-east-1',
    });
  });

  it('refuses a missing variable', () => {
    expect(() => loadConfig({ PORT: '3100' })).toThrow(/DATABASE_URL/);
  });

  it('refuses a wrong port', () => {
    expect(() => loadConfig({ ...valid, PORT: 'http' })).toThrow(/PORT/);
  });

  it('refuses a database URL that is not PostgreSQL', () => {
    expect(() => loadConfig({ ...valid, DATABASE_URL: 'mysql://x@y/z' })).toThrow(/DATABASE_URL/);
  });

  it('refuses short secrets', () => {
    for (const name of ['AUTH_SECRET', 'IDENTITY_HASH_KEY']) {
      expect(() => loadConfig({ ...valid, [name]: 'short' })).toThrow(new RegExp(name));
    }
  });

  it('refuses to use one secret for both sessions and fingerprints', () => {
    expect(() => loadConfig({ ...valid, IDENTITY_HASH_KEY: valid.AUTH_SECRET })).toThrow(
      /IDENTITY_HASH_KEY/,
    );
  });

  it('refuses a mail server that is not SMTP and a store that is not HTTP', () => {
    expect(() => loadConfig({ ...valid, SMTP_URL: 'http://127.0.0.1:1035' })).toThrow(/SMTP_URL/);
    expect(() => loadConfig({ ...valid, S3_ENDPOINT: 'ftp://127.0.0.1' })).toThrow(/S3_ENDPOINT/);
  });

  it('never repeats the values, which may hold a password', () => {
    expect(() => loadConfig({ ...valid, PORT: 'secret-value' })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('secret-value') }),
    );
  });
});
