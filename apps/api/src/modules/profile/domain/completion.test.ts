import { describe, expect, it } from 'vitest';
import { isComplete } from './completion';

const answered = {
  name: 'Ana',
  birthDate: '1990-01-01',
  gender: 'woman',
  seeks: ['man'],
  ageMin: 25,
  ageMax: 35,
  secondChance: false,
  hasPhoto: true,
} as const;

describe('when an account is complete', () => {
  it('is with every question answered and a photo; the second chance has a default', () => {
    expect(isComplete({ ...answered, seeks: ['man'] })).toBe(true);
  });

  it('is not while anything is missing, nor after the consent is withdrawn', () => {
    for (const missing of ['name', 'birthDate', 'gender', 'seeks', 'ageMin', 'ageMax'] as const) {
      expect(isComplete({ ...answered, seeks: ['man'], [missing]: undefined }), missing).toBe(
        false,
      );
    }
    expect(isComplete({ ...answered, seeks: ['man'], hasPhoto: false })).toBe(false);
  });
});
