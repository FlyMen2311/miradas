// The first question of sign-up (spec 002, story 2). The date cannot be changed once sent, and a mistake can shut
// someone out for a year, so it is confirmed first.

export type BirthDateState = {
  step: 'enter' | 'confirm';
  day: string;
  month: string;
  year: string;
  busy: boolean;
  error: 'invalid' | 'offline' | null;
};

export type BirthDateEvent =
  | { type: 'day' | 'month' | 'year'; value: string }
  | { type: 'continue' | 'confirm' | 'correct' }
  | { type: 'failed'; error: 'invalid' | 'offline' };

export const initialBirthDate: BirthDateState = {
  step: 'enter',
  day: '',
  month: '',
  year: '',
  busy: false,
  error: null,
};

const LENGTHS = { day: 2, month: 2, year: 4 } as const;

export function birthDateReducer(state: BirthDateState, event: BirthDateEvent): BirthDateState {
  if (event.type === 'failed') {
    const step = event.error === 'invalid' ? 'enter' : state.step;
    return { ...state, step, busy: false, error: event.error };
  }
  if (state.busy) return state;
  switch (event.type) {
    case 'day':
    case 'month':
    case 'year':
      return {
        ...state,
        [event.type]: event.value.replace(/\D/g, '').slice(0, LENGTHS[event.type]),
        error: null,
      };
    case 'continue':
      return isoDate(state.day, state.month, state.year)
        ? { ...state, step: 'confirm', error: null }
        : { ...state, error: 'invalid' };
    case 'correct':
      return { ...state, step: 'enter', error: null };
    case 'confirm':
      return { ...state, busy: true, error: null };
  }
}

/** `YYYY-MM-DD`, or null if that day does not exist. The server decides about the age. */
export function isoDate(day: string, month: string, year: string): string | null {
  if (!day || !month || year.length !== 4) return null;
  const value = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  const date = new Date(`${value}T00:00:00Z`);
  // JavaScript reads 31 April as 1 May: the date is real only if it reads back the same.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value) ? value : null;
}

const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

export function longDate(iso: string): string {
  const [year, month, day] = iso.split('-');
  return `${Number(day)} de ${MONTHS[Number(month) - 1]} de ${year}`;
}

export function birthDateResult(
  status: number | undefined,
): 'saved' | 'invalid' | 'underage' | 'signed-out' | 'offline' {
  if (status === 200 || status === 409) return 'saved';
  if (status === 400) return 'invalid';
  if (status === 403) return 'underage';
  if (status === 401) return 'signed-out';
  return 'offline';
}
