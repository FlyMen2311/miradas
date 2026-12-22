import { describe, expect, it } from 'vitest';
import { loadConfig } from './env';

const valid = { DATABASE_URL: 'postgres://miradas:secret@127.0.0.1:5442/miradas', PORT: '3100' };

describe('loadConfig', () => {
  it('reads a valid configuration', () => {
    expect(loadConfig(valid)).toEqual({ ...valid, PORT: 3100, HOST: '127.0.0.1' });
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

  it('never repeats the values, which may hold a password', () => {
    expect(() => loadConfig({ ...valid, PORT: 'secret-value' })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('secret-value') }),
    );
  });
});
