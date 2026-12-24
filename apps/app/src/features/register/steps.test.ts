import { describe, expect, it } from 'vitest';
import { nextStep, parseAges, parseName, placeOf, toggle } from './steps';

const nothing = { complete: false, secondChance: false, hasPhoto: false };
const answers = {
  birthDate: '1990-05-03',
  name: 'Ana',
  gender: 'woman' as const,
  seeks: ['man' as const],
  ageMin: 25,
  ageMax: 40,
};

describe('the order of sign-up', () => {
  it('asks one thing at a time, the birth date first', () => {
    const order = [
      ['birthDate', nothing],
      ['name', { ...nothing, birthDate: answers.birthDate }],
      ['gender', { ...nothing, birthDate: answers.birthDate, name: 'Ana' }],
      [
        'seeks',
        { ...nothing, birthDate: answers.birthDate, name: 'Ana', gender: 'woman' as const },
      ],
      ['ageRange', { ...nothing, ...answers, ageMin: undefined, ageMax: undefined }],
      ['secondChance', { ...nothing, ...answers }],
    ] as const;
    for (const [step, me] of order) expect(nextStep(me, false)).toBe(step);
  });

  it('says which question it is, in the order they are asked, the photo last', () => {
    expect(placeOf('birthDate')).toEqual({ at: 1, of: 7 });
    expect(placeOf('seeks')).toEqual({ at: 4, of: 7 });
    expect(placeOf('photo')).toEqual({ at: 7, of: 7 });
  });

  it('goes on where it was left, keeping what was answered', () => {
    // The consent was withdrawn: only that question comes back.
    expect(nextStep({ ...nothing, ...answers, seeks: undefined }, true)).toBe('seeks');
    expect(nextStep({ ...nothing, ...answers }, true)).toBe('photo');
    expect(nextStep({ ...nothing, ...answers, hasPhoto: true, complete: true }, false)).toBe(
      'done',
    );
  });
});

describe('what is checked before asking the server', () => {
  it('takes a name of 1 to 30 characters, without spaces around it', () => {
    expect(parseName('  Ana ')).toBe('Ana');
    expect(parseName('   ')).toBeNull();
    expect(parseName('a'.repeat(31))).toBeNull();
    expect(parseName('😀'.repeat(30))).not.toBeNull();
  });

  it('takes ages from 18 to 99, the lower first', () => {
    expect(parseAges('18', '99')).toEqual({ min: 18, max: 99 });
    for (const [min, max] of [
      ['', '30'],
      ['17', '30'],
      ['30', '29'],
      ['18', '100'],
      ['2.5', '30'],
    ]) {
      expect(parseAges(min ?? '', max ?? ''), `${min}-${max}`).toBeNull();
    }
  });

  it('marks and unmarks, in the order of the options', () => {
    const order = ['woman', 'man', 'non_binary'] as const;
    expect(toggle(['non_binary'], 'woman', order)).toEqual(['woman', 'non_binary']);
    expect(toggle(['woman', 'man'], 'woman', order)).toEqual(['man']);
  });
});
