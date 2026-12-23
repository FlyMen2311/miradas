import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';

/** What is encrypted. Each one has a key of its own, so that one can never pass for the other. */
type Purpose = 'apple-token' | 'ticket' | 'totp' | 'age-image' | 'evidence';

const keyFrom = (secret: string, purpose: Purpose) =>
  Buffer.from(hkdfSync('sha256', secret, '', purpose, 32));

/** AES-256-GCM, as `iv.tag.text`. */
export function encrypt(secret: string, purpose: Purpose, text: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', keyFrom(secret, purpose), iv);
  const body = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map((part) => part.toString('base64url')).join('.');
}

/** Throws if it was changed or written with another secret. */
export function decrypt(secret: string, purpose: Purpose, encrypted: string): string {
  const [iv, tag, body] = encrypted.split('.').map((part) => Buffer.from(part, 'base64url'));
  if (!iv || !tag || !body) throw new Error('Not an encrypted value');
  const decipher = createDecipheriv('aes-256-gcm', keyFrom(secret, purpose), iv, {
    authTagLength: 16,
  });
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(body), decipher.final()]).toString('utf8');
}
