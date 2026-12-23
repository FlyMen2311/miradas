import { Secret, TOTP } from 'otpauth';
import type { CheckTotp } from '../application/enter';

const PERIOD = 30;
const totp = (secret: string, label = '') =>
  new TOTP({ issuer: 'Miradas', label, secret: Secret.fromBase32(secret), period: PERIOD });

export const newSecret = () => new Secret({ size: 20 }).base32;

/** What an authenticator app reads to start giving codes. */
export const setupAddress = (secret: string) => totp(secret, 'Miradas').toString();

export const checkTotp: CheckTotp = (secret, code, now) => {
  if (!/^\d{6}$/.test(code)) return null;
  // The one before and the one after too: phones are not all on time.
  const delta = totp(secret).validate({ token: code, timestamp: now.getTime(), window: 1 });
  return delta === null ? null : Math.floor(now.getTime() / 1_000 / PERIOD) + delta;
};

/** For the tests, and nothing else: who moderates gets theirs from their own app. */
export const codeAt = (secret: string, when: Date) =>
  totp(secret).generate({ timestamp: when.getTime() });
