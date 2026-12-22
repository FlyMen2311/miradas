import { describe, expect, it } from 'vitest';
import {
  initialSignIn,
  type SignInEvent,
  type SignInState,
  signInReducer,
  toFailure,
  waitText,
} from './sign-in-state';

const run = (...events: SignInEvent[]): SignInState => events.reduce(signInReducer, initialSignIn);

const asked: SignInEvent[] = [{ type: 'email', value: ' ana@example.com ' }, { type: 'submit' }];
const onCode: SignInEvent[] = [...asked, { type: 'done' }];
const checking: SignInEvent[] = [...onCode, { type: 'code', value: '123456' }, { type: 'submit' }];

describe('signing in', () => {
  it('opens Google and, if it is cancelled, stays as it was', () => {
    const typed: SignInEvent = { type: 'email', value: 'ana@example.com' };
    expect(run(typed, { type: 'google' }).busy).toBe('google');
    expect(run(typed, { type: 'google' }, { type: 'cancelled' })).toEqual(run(typed));
  });

  it('keeps what Google said until the code of that same address', () => {
    const failure = { kind: 'notLinked', email: 'ana@example.com', idToken: 'token' } as const;
    const refused: SignInEvent[] = [{ type: 'google' }, { type: 'failed', failure }];
    expect(run(...refused)).toMatchObject({
      step: 'email',
      email: 'ana@example.com',
      join: 'token',
      busy: null,
    });
    expect(run(...refused, { type: 'submit' }, { type: 'done' })).toMatchObject({
      step: 'code',
      join: 'token',
    });
    expect(run(...refused, { type: 'email', value: 'otra@example.com' }).join).toBeNull();
  });

  it('asks for a code only for something that looks like an address', () => {
    for (const value of ['', 'ana', 'ana@', 'ana@example', 'a na@example.com']) {
      const state = run({ type: 'email', value }, { type: 'submit' });
      expect(state.busy, value).toBeNull();
      expect(state.error?.kind, value).toBe('invalidEmail');
    }
    expect(run(...asked)).toMatchObject({
      busy: 'sending',
      email: 'ana@example.com',
      step: 'email',
    });
  });

  it('moves to the code once it is sent', () => {
    expect(run(...onCode)).toMatchObject({ step: 'code', busy: null, error: null, resent: false });
  });

  it('keeps only digits, six at most', () => {
    expect(run(...onCode, { type: 'code', value: '12 3-45678' }).code).toBe('123456');
  });

  it('checks only a complete code', () => {
    const state = run(...onCode, { type: 'code', value: '123' }, { type: 'submit' });
    expect(state).toMatchObject({ busy: null, error: { kind: 'incompleteCode' } });
    expect(run(...checking).busy).toBe('verifying');
  });

  it('keeps what was typed when something fails', () => {
    const state = run(...checking, { type: 'failed', failure: { kind: 'offline' } });
    expect(state).toMatchObject({
      step: 'code',
      email: 'ana@example.com',
      code: '123456',
      busy: null,
      error: { kind: 'offline' },
    });
    expect(run(...checking, { type: 'failed', failure: { kind: 'wrongCode' } }).code).toBe(
      '123456',
    );
    expect(run(...asked, { type: 'failed', failure: { kind: 'offline' } })).toMatchObject({
      step: 'email',
      email: 'ana@example.com',
    });
  });

  it('forgets the error as soon as the person types again', () => {
    const failed: SignInEvent[] = [...checking, { type: 'failed', failure: { kind: 'wrongCode' } }];
    expect(run(...failed, { type: 'code', value: '12345' }).error).toBeNull();
  });

  it('ignores taps and typing while waiting for the server', () => {
    expect(run(...asked, { type: 'submit' }).busy).toBe('sending');
    expect(run(...asked, { type: 'email', value: 'otra@example.com' }).email).toBe(
      'ana@example.com',
    );
    expect(run(...checking, { type: 'resend' }).busy).toBe('verifying');
    expect(run(...checking, { type: 'changeEmail' }).step).toBe('code');
  });

  it('sends another code on request, saying so and emptying the old one', () => {
    const again: SignInEvent[] = [...onCode, { type: 'code', value: '123456' }, { type: 'resend' }];
    expect(run(...again)).toMatchObject({ busy: 'sending', step: 'code' });
    expect(run(...again, { type: 'done' })).toMatchObject({ code: '', resent: true, step: 'code' });
  });

  it('goes back to change the address, keeping it', () => {
    expect(run(...onCode, { type: 'changeEmail' })).toMatchObject({
      step: 'email',
      email: 'ana@example.com',
      code: '',
    });
  });

  it('lets someone who already has a code type it when no other can be sent yet', () => {
    const limited: SignInEvent[] = [...asked, { type: 'failed', failure: { kind: 'tooMany' } }];
    expect(run(...limited, { type: 'haveCode' })).toMatchObject({ step: 'code', error: null });
  });

  it('stays busy after the right code, until the signed-in screen replaces this one', () => {
    expect(run(...checking, { type: 'done' }).busy).toBe('verifying');
  });
});

describe('the answers of the server', () => {
  it('names what went wrong', () => {
    expect(toFailure({ status: 400, code: 'INVALID_OTP' })).toEqual({ kind: 'wrongCode' });
    expect(toFailure({ status: 400, code: 'OTP_EXPIRED' })).toEqual({ kind: 'expiredCode' });
    expect(toFailure({ status: 403, code: 'TOO_MANY_ATTEMPTS' })).toEqual({
      kind: 'tooManyAttempts',
    });
    expect(toFailure({ status: 429, code: 'TOO_MANY_CODES', retryAfter: 58 })).toEqual({
      kind: 'tooMany',
      retryAfter: 58,
    });
    expect(toFailure({ status: 429 })).toEqual({ kind: 'tooMany' });
    // Refused for their age less than a year ago.
    expect(toFailure({ status: 403, code: 'UNDERAGE_BLOCKED' })).toEqual({ kind: 'blocked' });
    for (const status of [0, 500, undefined])
      expect(toFailure({ status })).toEqual({ kind: 'offline' });
  });

  it('says how long to wait in seconds, or in minutes rounded up', () => {
    expect(waitText(58)).toEqual({ unit: 'seconds', count: 58 });
    expect(waitText(61)).toEqual({ unit: 'minutes', count: 2 });
    expect(waitText(3600)).toEqual({ unit: 'minutes', count: 60 });
  });
});
