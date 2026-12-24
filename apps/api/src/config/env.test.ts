import { generateKeyPairSync } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { loadConfig } from './env';

const valid = {
  DATABASE_URL: 'postgres://miradas:secret@127.0.0.1:5442/miradas',
  PORT: '3100',
  AUTH_URL: 'http://127.0.0.1:3100',
  AUTH_SECRET: 'a'.repeat(32),
  IDENTITY_HASH_KEY: 'b'.repeat(32),
  VALKEY_URL: 'redis://127.0.0.1:6389',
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
      MODELS_DIR: 'models',
      FCM_URL: 'https://fcm.googleapis.com',
      GOOGLE_TOKEN_URL: 'https://oauth2.googleapis.com/token',
      APNS_URL: 'https://api.push.apple.com',
    });
  });

  it('refuses a position store that is not one', () => {
    expect(() => loadConfig({ ...valid, VALKEY_URL: 'http://127.0.0.1:6389' })).toThrow(
      /VALKEY_URL/,
    );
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

describe('the keys of Google and Apple', () => {
  const load = (extra: Record<string, string>) =>
    loadConfig({
      DATABASE_URL: 'postgres://a@b/c',
      PORT: '1',
      AUTH_URL: 'http://a',
      AUTH_SECRET: 'a'.repeat(32),
      IDENTITY_HASH_KEY: 'b'.repeat(32),
      VALKEY_URL: 'redis://a',
      SMTP_URL: 'smtp://a',
      MAIL_FROM: 'a@b',
      S3_ENDPOINT: 'http://a',
      S3_ACCESS_KEY: 'a',
      S3_SECRET_KEY: 'a',
      S3_BUCKET: 'abc',
      ...extra,
    });

  it('are optional, and empty is the same as absent', () => {
    const config = load({ GOOGLE_CLIENT_IDS: '', APPLE_BUNDLE_ID: '', APPLE_PRIVATE_KEY: '' });
    expect(config.GOOGLE_CLIENT_IDS).toBeUndefined();
    expect(config.APPLE_BUNDLE_ID).toBeUndefined();
  });

  it('are read as they come in a .env file', () => {
    const config = load({
      GOOGLE_CLIENT_IDS: 'web, ios',
      APPLE_BUNDLE_ID: 'app.miradas',
      APPLE_TEAM_ID: 'T',
      APPLE_KEY_ID: 'K',
      APPLE_PRIVATE_KEY: String.raw`a\nb`,
    });
    expect(config.GOOGLE_CLIENT_IDS).toEqual(['web', 'ios']);
    expect(config.APPLE_PRIVATE_KEY).toBe('a\nb');
  });

  it('go together for Apple', () => {
    expect(() => load({ APPLE_BUNDLE_ID: 'app.miradas' })).toThrow('APPLE_');
  });

  it('read the account for notices, and never say what a wrong one had', () => {
    const { privateKey } = generateKeyPairSync('rsa', {
      modulusLength: 2048,
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      publicKeyEncoding: { type: 'spki', format: 'pem' },
    });
    const file = { project_id: 'p', client_email: 'a@b', private_key: privateKey };
    expect(load({ FCM_SERVICE_ACCOUNT: JSON.stringify(file) }).FCM_SERVICE_ACCOUNT).toEqual({
      projectId: 'p',
      email: 'a@b',
      privateKey,
    });
    expect(load({ FCM_SERVICE_ACCOUNT: '' }).FCM_SERVICE_ACCOUNT).toBeUndefined();
    for (const wrong of [
      '{"private_key": "secreto',
      JSON.stringify({ ...file, private_key: 'secreto' }),
    ]) {
      let said = '';
      try {
        load({ FCM_SERVICE_ACCOUNT: wrong });
      } catch (error) {
        said = String(error);
      }
      expect(said).toContain('FCM_SERVICE_ACCOUNT');
      expect(said).not.toContain('secreto');
    }
  });

  it('go together for the notices of Apple', () => {
    expect(() => load({ APNS_KEY_ID: 'K' })).toThrow('APNS_');
    expect(() => load({ APNS_KEY_ID: 'K', APNS_PRIVATE_KEY: 'k' })).toThrow('APNS_');
  });
});
