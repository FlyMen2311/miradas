import { describe, expect, it } from 'vitest';
import { CONSENT_VERSION, parseAgeRange, parseProfile, parseSeeks } from './preference';

describe('the name, gender and second chance (data-model.md profile)', () => {
  it('trims the name and takes 1 to 30 characters', () => {
    expect(parseProfile({ name: '  Ana  ' })).toEqual({ name: 'Ana' });
    expect(parseProfile({ name: 'a'.repeat(30) })).toEqual({ name: 'a'.repeat(30) });
    // Counted as people count them, not as UTF-16 units.
    expect(parseProfile({ name: '😀'.repeat(30) })).not.toBeNull();
    for (const name of ['', '   ', 'a'.repeat(31), 'Ana\nMaría', 'Ana\u202e', 5]) {
      expect(parseProfile({ name }), String(name)).toBeNull();
    }
  });

  it('takes only the three genders, a yes or no, and no other field', () => {
    expect(parseProfile({ gender: 'non_binary', secondChance: true })).toEqual({
      gender: 'non_binary',
      secondChance: true,
    });
    for (const body of [{ gender: 'x' }, { secondChance: 'yes' }, { birthDate: '1990-01-01' }]) {
      expect(parseProfile(body), JSON.stringify(body)).toBeNull();
    }
    for (const body of [{}, null, 'Ana', []]) expect(parseProfile(body)).toBeNull();
  });
});

describe('who the person wants to meet (preference.seeks, consent)', () => {
  const seeks = (value: unknown, consentVersion: unknown = CONSENT_VERSION) =>
    parseSeeks({ seeks: value, consentVersion });

  it('needs one or more of the three, each once', () => {
    expect(seeks(['woman', 'non_binary'])).toEqual(['woman', 'non_binary']);
    for (const value of [[], ['woman', 'woman'], ['x'], 'woman', undefined]) {
      expect(seeks(value), JSON.stringify(value)).toBeNull();
    }
  });

  it('is kept only with consent to the text the person is shown today', () => {
    expect(seeks(['man'], '2020-01-01')).toBeNull();
    expect(parseSeeks({ seeks: ['man'] })).toBeNull();
  });
});

describe('between which ages (preference.age_min, preference.age_max)', () => {
  it('goes from 18 to 99, the lower first', () => {
    expect(parseAgeRange({ min: 18, max: 18 })).toEqual({ min: 18, max: 18 });
    expect(parseAgeRange({ min: 25, max: 99 })).toEqual({ min: 25, max: 99 });
    for (const [min, max] of [
      [17, 30],
      [18, 100],
      [30, 29],
      [20.5, 30],
      ['20', 30],
    ]) {
      expect(parseAgeRange({ min, max }), `${min}-${max}`).toBeNull();
    }
  });
});
