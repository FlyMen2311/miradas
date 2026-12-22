import { describe, expect, it } from 'vitest';
import {
  type BirthDateEvent,
  type BirthDateState,
  birthDateReducer,
  birthDateResult,
  initialBirthDate,
  isoDate,
  longDate,
} from './birth-date-state';

const run = (...events: BirthDateEvent[]): BirthDateState =>
  events.reduce(birthDateReducer, initialBirthDate);

const typed: BirthDateEvent[] = [
  { type: 'day', value: '3' },
  { type: 'month', value: '5' },
  { type: 'year', value: '1990' },
];
const confirming: BirthDateEvent[] = [...typed, { type: 'continue' }];

describe('the birth date typed as three numbers', () => {
  it('makes a date only of a day that exists', () => {
    expect(isoDate('3', '5', '1990')).toBe('1990-05-03');
    expect(isoDate('29', '02', '2000')).toBe('2000-02-29');
    expect(isoDate('29', '2', '2001')).toBeNull();
    expect(isoDate('31', '4', '1990')).toBeNull();
    expect(isoDate('1', '13', '1990')).toBeNull();
    expect(isoDate('1', '1', '90')).toBeNull();
    expect(isoDate('', '1', '1990')).toBeNull();
  });

  it('keeps only digits, as many as the field takes', () => {
    expect(run({ type: 'day', value: '0a35' }).day).toBe('03');
    expect(run({ type: 'year', value: '1990.5' }).year).toBe('1990');
  });

  it('asks to confirm before sending, because it cannot be changed', () => {
    expect(run(...confirming)).toMatchObject({ step: 'confirm', busy: false, error: null });
    expect(run(...confirming, { type: 'confirm' }).busy).toBe(true);
    expect(run(...confirming, { type: 'correct' })).toMatchObject({ step: 'enter', day: '3' });
  });

  it('does not go on with a date that does not exist', () => {
    const state = run({ type: 'day', value: '31' }, { type: 'continue' });
    expect(state).toMatchObject({ step: 'enter', error: 'invalid', day: '31' });
  });

  it('keeps the date when the server does not answer, and ignores taps while waiting', () => {
    const waiting: BirthDateEvent[] = [...confirming, { type: 'confirm' }];
    expect(run(...waiting, { type: 'correct' }).step).toBe('confirm');
    expect(run(...waiting, { type: 'failed', error: 'offline' })).toMatchObject({
      step: 'confirm',
      busy: false,
      error: 'offline',
      year: '1990',
    });
    expect(run(...waiting, { type: 'failed', error: 'invalid' }).step).toBe('enter');
  });
});

describe('the answer to a birth date', () => {
  it('is one of five things', () => {
    expect(birthDateResult(200)).toBe('saved');
    // Saved earlier, from here or from another phone: go on with what the server has.
    expect(birthDateResult(409)).toBe('saved');
    expect(birthDateResult(400)).toBe('invalid');
    expect(birthDateResult(403)).toBe('underage');
    expect(birthDateResult(401)).toBe('signed-out');
    expect(birthDateResult(500)).toBe('offline');
    expect(birthDateResult(undefined)).toBe('offline');
  });
});

it('writes the date in words, in Spanish', () => {
  expect(longDate('1990-05-03')).toBe('3 de mayo de 1990');
});
