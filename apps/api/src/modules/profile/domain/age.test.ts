import { describe, expect, it } from 'vitest';
import { checkBirthDate } from './age';

const on = (day: string) => new Date(`${day}T12:00:00Z`);

describe('the age rule (research D5)', () => {
  it('lets in from the day of the 18th birthday, not the day before', () => {
    expect(checkBirthDate('2008-12-22', on('2026-12-22'))).toBe('adult');
    expect(checkBirthDate('2008-12-23', on('2026-12-22'))).toBe('underage');
    expect(checkBirthDate('1970-01-01', on('2026-12-22'))).toBe('adult');
  });

  it('counts someone born on 29 February on 1 March', () => {
    expect(checkBirthDate('2008-02-29', on('2026-02-28'))).toBe('underage');
    expect(checkBirthDate('2008-02-29', on('2026-03-01'))).toBe('adult');
  });

  // UTC is behind Spain: a birthday is never counted before it has begun there.
  it('takes today from UTC, whatever the time zone of the server', () => {
    expect(checkBirthDate('2008-12-22', new Date('2026-12-22T00:30:00+02:00'))).toBe('underage');
    expect(checkBirthDate('2008-12-22', new Date('2026-12-22T00:30:00Z'))).toBe('adult');
  });

  it('refuses what is not a date someone alive could have been born on', () => {
    for (const value of [
      '',
      '22/12/2000',
      '2000-13-01',
      '2001-02-29',
      '2030-01-01',
      '1899-12-31',
    ]) {
      expect(checkBirthDate(value, on('2026-12-22')), value).toBe('invalid');
    }
    expect(checkBirthDate('2000-02-29', on('2026-12-22'))).toBe('adult');
  });
});
