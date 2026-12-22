import { describe, expect, it } from 'vitest';
import { decrypt, encrypt } from './encryption';

describe('encryption at rest', () => {
  it('gives back what was written, never written twice the same way', () => {
    const one = encrypt('secret', 'token');
    expect(decrypt('secret', one)).toBe('token');
    expect(encrypt('secret', 'token')).not.toBe(one);
    expect(one).not.toContain('token');
  });

  it('refuses another secret and a changed value', () => {
    const one = encrypt('secret', 'token');
    expect(() => decrypt('other', one)).toThrow();
    const [iv, tag, body = ''] = one.split('.');
    const changed = Buffer.from(body, 'base64url');
    changed[0] = (changed[0] ?? 0) ^ 1;
    expect(() => decrypt('secret', [iv, tag, changed.toString('base64url')].join('.'))).toThrow();
  });
});
