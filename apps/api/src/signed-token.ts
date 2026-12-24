import { type KeyObject, sign } from 'node:crypto';

const ALGORITHM = { ES256: { dsaEncoding: 'ieee-p1363' as const }, RS256: {} };

/** A JWT of our own, for the services that ask for one. Node signs it: it needs no library (research D1). */
export function signedToken(
  alg: keyof typeof ALGORITHM,
  key: KeyObject,
  header: object,
  claims: object,
): string {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const text = `${part({ alg, ...header })}.${part(claims)}`;
  const signature = sign('sha256', Buffer.from(text), { key, ...ALGORITHM[alg] });
  return `${text}.${signature.toString('base64url')}`;
}
