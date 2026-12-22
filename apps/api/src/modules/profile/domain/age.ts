export const ADULT_AGE = 18;
/** Earlier years are a typing mistake, not a person. */
const EARLIEST = '1900-01-01';

export type BirthDateCheck = 'adult' | 'underage' | 'invalid';

/**
 * Judges a `YYYY-MM-DD` birth date on the UTC day of `now`. Dates are compared as text, so 29 February of a year that
 * has none falls between 28 February and 1 March: its people come of age on 1 March.
 */
export function checkBirthDate(birthDate: string, now: Date): BirthDateCheck {
  const today = now.toISOString().slice(0, 10);
  if (!isCalendarDate(birthDate) || birthDate < EARLIEST || birthDate > today) return 'invalid';
  const comesOfAge = `${Number(birthDate.slice(0, 4)) + ADULT_AGE}${birthDate.slice(4)}`;
  return today >= comesOfAge ? 'adult' : 'underage';
}

function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  // JavaScript reads 31 April as 1 May: the date is real only if it reads back the same.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}
