import type { Gender } from '../../profile/domain/me';

export type Person = {
  id: string;
  /** Every question answered and a photo. */
  complete: boolean;
  /** Out of sight or suspended (spec 007): nobody comes across them, nor they across anyone. */
  restricted?: boolean;
  name?: string;
  gender?: Gender;
  birthDate?: string;
  seeks?: Gender[];
  ageMin?: number;
  ageMax?: number;
};

/** What two people have done about each other: a block, whoever made it, or having undone their contact. */
export type Between = { blocked: boolean; apart: boolean };
export const NOTHING_BETWEEN: Between = { blocked: false, apart: false };

/**
 * The only place that says who may know of whom (research D7): when they meet, and again each time one is shown to the
 * other. It is the same in both directions.
 */
export function canMeet(a: Person, b: Person, { blocked, apart }: Between, now: Date): boolean {
  if (a.id === b.id || a.restricted || b.restricted || blocked || apart) return false;
  return wants(a, b, now) && wants(b, a, now);
}

/**
 * Whether two who said yes to each other are still shown. What they look for no longer counts, only a block: it is the
 * same in both directions.
 */
export function keepInTouch(a: Person, b: Person, { blocked }: Between): boolean {
  return a.id !== b.id && !blocked;
}

function wants(one: Person, other: Person, now: Date): boolean {
  if (!one.complete || !one.seeks || one.ageMin === undefined || one.ageMax === undefined) {
    return false;
  }
  if (!other.gender || !other.birthDate || !one.seeks.includes(other.gender)) return false;
  const age = yearsOld(other.birthDate, now);
  return one.ageMin <= age && age <= one.ageMax;
}

/** On the UTC day of `now`, as the check of being 18. */
export function yearsOld(birthDate: string, now: Date): number {
  const today = now.toISOString().slice(0, 10);
  const years = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4));
  return today.slice(5) >= birthDate.slice(5) ? years : years - 1;
}
