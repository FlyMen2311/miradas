// What sign-up asks, in which order (spec 002, story 3), worked out from what the server already has: leaving and
// coming back continues where it was.
import type { Me } from '@miradas/api-client';

export type Step =
  'birthDate' | 'name' | 'gender' | 'seeks' | 'ageRange' | 'secondChance' | 'photo' | 'done';

/** In the order they are asked. */
const ASKED = [
  'birthDate',
  'name',
  'gender',
  'seeks',
  'ageRange',
  'secondChance',
  'photo',
] as const satisfies readonly Step[];

/** Which question this is, and of how many. */
export const placeOf = (step: Exclude<Step, 'done'>) => ({
  at: ASKED.indexOf(step) + 1,
  of: ASKED.length,
});

export const GENDERS = ['woman', 'man', 'non_binary'] as const;
export type Gender = (typeof GENDERS)[number];

/** The consent text shown with the question about who to meet; the server only accepts the current one. */
export const CONSENT_VERSION = '2026-12-22';

/**
 * `secondChanceSeen`: the second chance has a value from the start, so whether it was asked is only known while the app
 * is open; asking again after leaving costs one tap and loses nothing.
 */
export function nextStep(me: Me, secondChanceSeen: boolean): Step {
  if (me.complete) return 'done';
  if (!me.birthDate) return 'birthDate';
  if (!me.name) return 'name';
  if (!me.gender) return 'gender';
  if (!me.seeks?.length) return 'seeks';
  if (me.ageMin === undefined || me.ageMax === undefined) return 'ageRange';
  if (!secondChanceSeen) return 'secondChance';
  return 'photo';
}

export function parseName(typed: string): string | null {
  const name = typed.trim();
  const length = [...name].length;
  return length >= 1 && length <= 30 ? name : null;
}

export function parseAges(min: string, max: string): { min: number; max: number } | null {
  if (!/^\d{2}$/.test(min) || !/^\d{2}$/.test(max)) return null;
  const range = { min: Number(min), max: Number(max) };
  return range.min >= 18 && range.min <= range.max ? range : null;
}

export function toggle<T>(chosen: readonly T[], value: T, order: readonly T[]): T[] {
  return order.filter((option) => (option === value) !== chosen.includes(option));
}
