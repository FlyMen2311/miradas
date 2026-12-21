import { describe, expect, it } from 'vitest';
import { healthOf } from './health-status';

describe('healthOf', () => {
  it('is ok when every probe is ok', () => {
    expect(healthOf({ database: 'ok' })).toEqual({ status: 'ok', checks: { database: 'ok' } });
  });

  it('is unavailable when the database is down', () => {
    expect(healthOf({ database: 'down' })).toEqual({
      status: 'unavailable',
      checks: { database: 'down' },
    });
  });
});
