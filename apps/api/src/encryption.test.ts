import { describe, expect, it } from 'vitest';
import { decrypt, encrypt } from './encryption';

describe('encryption at rest', () => {
  it('gives back what was written, never written twice the same way', () => {
    const one = encrypt('secret', 'apple-token', 'token');
    expect(decrypt('secret', 'apple-token', one)).toBe('token');
    expect(encrypt('secret', 'apple-token', 'token')).not.toBe(one);
    expect(one).not.toContain('token');
  });

  it('refuses another secret, another purpose and a changed value', () => {
    const one = encrypt('secret', 'apple-token', 'token');
    expect(() => decrypt('secret', 'ticket', one)).toThrow();
    expect(() => decrypt('other', 'apple-token', one)).toThrow();
    const [iv, tag, body = ''] = one.split('.');
    const changed = Buffer.from(body, 'base64url');
    changed[0] = (changed[0] ?? 0) ^ 1;
    expect(() =>
      decrypt('secret', 'apple-token', [iv, tag, changed.toString('base64url')].join('.')),
    ).toThrow();
  });
});
