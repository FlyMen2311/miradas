import { createHmac } from 'node:crypto';

/** A keyed fingerprint: the same value gives the same one, and without the key it cannot be traced back. */
export function fingerprint(key: string, value: string): string {
  return createHmac('sha256', key).update(value.trim().toLowerCase()).digest('hex');
}
