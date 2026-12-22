import { GENDERS, type Gender } from './me';

/** The consent text the app shows about orientation; a new text gets a new version and is asked for again. */
export const CONSENT_VERSION = '2026-12-22';

export const AGE_LIMITS = { min: 18, max: 99 } as const;
const NAME_LENGTH = 30;
/** Line breaks, other controls and the marks that reorder text have no place in a name. */
const NOT_IN_A_NAME = /[\p{Cc}\u200e\u200f\u202a-\u202e\u2066-\u2069]/u;

export type ProfilePatch = { name?: string; gender?: Gender; secondChance?: boolean };

const asObject = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const isGender = (value: unknown): value is Gender => GENDERS.includes(value as Gender);

/** The answers a request brings, or null if it brings none or any of them is not valid. */
export function parseProfile(body: unknown): ProfilePatch | null {
  const patch: ProfilePatch = {};
  const entries = Object.entries(asObject(body));
  for (const [key, value] of entries) {
    if (key === 'name' && typeof value === 'string') {
      const name = value.trim();
      const length = [...name].length;
      if (length < 1 || length > NAME_LENGTH || NOT_IN_A_NAME.test(name)) return null;
      patch.name = name;
    } else if (key === 'gender' && isGender(value)) patch.gender = value;
    else if (key === 'secondChance' && typeof value === 'boolean') patch.secondChance = value;
    else return null;
  }
  return entries.length > 0 ? patch : null;
}

export function parseSeeks(body: unknown): Gender[] | null {
  const { seeks, consentVersion } = asObject(body);
  if (consentVersion !== CONSENT_VERSION || !Array.isArray(seeks)) return null;
  const valid = seeks.length > 0 && seeks.every(isGender) && new Set(seeks).size === seeks.length;
  return valid ? (seeks as Gender[]) : null;
}

export function parseAgeRange(body: unknown): { min: number; max: number } | null {
  const { min, max } = asObject(body);
  if (!Number.isInteger(min) || !Number.isInteger(max)) return null;
  const range = { min: min as number, max: max as number };
  const valid =
    AGE_LIMITS.min <= range.min && range.min <= range.max && range.max <= AGE_LIMITS.max;
  return valid ? range : null;
}
