import { describe, expect, it } from 'vitest';
import { canMeet, keepInTouch, NOTHING_BETWEEN, type Person, yearsOld } from './can-meet';

const NOW = new Date('2026-12-22T12:00:00Z');

const julia: Person = {
  id: 'julia',
  complete: true,
  gender: 'woman',
  birthDate: '1990-05-03',
  seeks: ['man'],
  ageMin: 30,
  ageMax: 40,
};
const marcos: Person = {
  ...julia,
  id: 'marcos',
  gender: 'man',
  birthDate: '1992-01-10',
  seeks: ['woman', 'non_binary'],
};

/** Whatever the order, the answer has to be the same. */
function meet(a: Person, b: Person, blocked = false, apart = false) {
  const between = { blocked, apart };
  const answers = [canMeet(a, b, between, NOW), canMeet(b, a, between, NOW)];
  expect(answers[0]).toBe(answers[1]);
  return answers[0];
}

describe('two who undid their contact', () => {
  it('do not see each other while they are apart', () => {
    expect([meet(julia, marcos), meet(julia, marcos, false, true)]).toEqual([true, false]);
  });
});

describe('who has said yes to whom', () => {
  it('stays, whatever they look for now, until one blocks the other', () => {
    const changed: Person = { ...marcos, seeks: undefined, complete: false };
    expect(canMeet(julia, changed, NOTHING_BETWEEN, NOW)).toBe(false);
    expect([
      keepInTouch(julia, changed, NOTHING_BETWEEN),
      keepInTouch(changed, julia, NOTHING_BETWEEN),
    ]).toEqual([true, true]);
    expect([
      keepInTouch(julia, marcos, { blocked: true, apart: false }),
      keepInTouch(julia, julia, NOTHING_BETWEEN),
    ]).toEqual([false, false]);
  });
});

describe('who can meet whom', () => {
  it('is two people who each want what the other is', () => {
    expect(meet(julia, marcos)).toBe(true);
    expect(meet({ ...julia, gender: 'non_binary' }, marcos)).toBe(true);
    expect(meet({ ...julia, seeks: ['woman'] }, marcos)).toBe(false);
    expect(meet(julia, { ...marcos, seeks: ['man'] })).toBe(false);
  });

  it('is nobody without an answer, a complete account, or with a block', () => {
    expect(meet({ ...julia, seeks: undefined }, marcos)).toBe(false);
    expect(meet({ ...julia, complete: false }, marcos)).toBe(false);
    expect(meet(julia, marcos, true)).toBe(false);
  });

  it('does not let anyone meet someone with a restriction, and leaves their contacts as they are', () => {
    const restricted = { ...julia, restricted: true };
    expect(meet(restricted, marcos)).toBe(false);
    expect(meet(marcos, restricted)).toBe(false);
    expect(keepInTouch(marcos, restricted, NOTHING_BETWEEN)).toBe(true);
  });

  it('is not oneself', () => {
    const anyone: Person = { ...julia, seeks: ['woman'] };
    expect(meet(anyone, anyone)).toBe(false);
  });

  it('includes both ends of the ages', () => {
    // Marcos is 34.
    expect(meet({ ...julia, ageMin: 34 }, marcos)).toBe(true);
    expect(meet({ ...julia, ageMin: 35 }, marcos)).toBe(false);
    expect(meet({ ...julia, ageMax: 34 }, marcos)).toBe(true);
    expect(meet({ ...julia, ageMin: 18, ageMax: 33 }, marcos)).toBe(false);
  });

  it('counts the years on the day, birthday included', () => {
    expect(yearsOld('1990-12-22', NOW)).toBe(36);
    expect(yearsOld('1990-12-23', NOW)).toBe(35);
    expect(yearsOld('2008-02-29', new Date('2026-02-28T12:00:00Z'))).toBe(17);
    expect(yearsOld('2008-02-29', new Date('2026-03-01T12:00:00Z'))).toBe(18);
  });
});
