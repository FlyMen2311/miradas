import type { Config } from '../src/config/env';

/** A configuration for tests: every address is unreachable unless a test replaces it with a real service's. */
export function testConfig(overrides: Partial<Config> = {}): Config {
  return {
    DATABASE_URL: 'postgres://unused@127.0.0.1:1/unused',
    PORT: 3100,
    HOST: '127.0.0.1',
    AUTH_URL: 'http://127.0.0.1:3100',
    AUTH_SECRET: 'test-only-session-secret-0123456789',
    IDENTITY_HASH_KEY: 'test-only-fingerprint-key-0123456789',
    VALKEY_URL: 'redis://127.0.0.1:1',
    SMTP_URL: 'smtp://127.0.0.1:1',
    MAIL_FROM: 'Miradas <hola@miradas.test>',
    S3_ENDPOINT: 'http://127.0.0.1:1',
    S3_ACCESS_KEY: 'test',
    S3_SECRET_KEY: 'test-only-password',
    S3_BUCKET: 'miradas-photos',
    S3_REGION: 'us-east-1',
    MODELS_DIR: '/nowhere',
    TRUSTED_PROXIES: undefined,
    APPLE_BUNDLE_ID: undefined,
    APPLE_TEAM_ID: undefined,
    APPLE_KEY_ID: undefined,
    APPLE_PRIVATE_KEY: undefined,
    FCM_SERVICE_ACCOUNT: undefined,
    FCM_URL: 'http://127.0.0.1:1',
    GOOGLE_TOKEN_URL: 'http://127.0.0.1:1',
    APNS_KEY_ID: undefined,
    APNS_PRIVATE_KEY: undefined,
    APNS_URL: 'http://127.0.0.1:1',
    ...overrides,
  };
}
