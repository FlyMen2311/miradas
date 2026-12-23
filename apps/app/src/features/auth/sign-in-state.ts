// The two steps of signing in by mail (spec 002, story 1) as a state machine: nothing typed is ever lost, and the
// screen only has to send the request that `busy` names.

export type Failure =
  | {
      kind:
        | 'wrongCode'
        | 'expiredCode'
        | 'tooManyAttempts'
        | 'blocked'
        | 'suspended'
        | 'offline'
        | 'google';
    }
  /** Google's address already has an account: its code proves it, and then they are joined. */
  | { kind: 'notLinked'; email: string; idToken: string }
  /** `retryAfter`: seconds until another code can be asked for, when the server says. */
  | { kind: 'tooMany'; retryAfter?: number };

export type SignInState = {
  step: 'email' | 'code';
  email: string;
  code: string;
  busy: null | 'sending' | 'verifying' | 'google';
  error: Failure | { kind: 'invalidEmail' | 'incompleteCode' } | null;
  /** Google's token to join to the account once the code of `email` is right. */
  join: string | null;
  /** Another code has just been sent. */
  resent: boolean;
};

export type SignInEvent =
  | { type: 'email' | 'code'; value: string }
  | { type: 'submit' | 'resend' | 'changeEmail' | 'haveCode' | 'done' | 'google' | 'cancelled' }
  | { type: 'failed'; failure: Failure };

export const initialSignIn: SignInState = {
  step: 'email',
  email: '',
  code: '',
  busy: null,
  error: null,
  join: null,
  resent: false,
};

const CODE_LENGTH = 6;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function signInReducer(state: SignInState, event: SignInEvent): SignInState {
  if (event.type === 'failed') {
    const { failure } = event;
    const joining =
      failure.kind === 'notLinked'
        ? { email: failure.email || state.email, join: failure.idToken }
        : {};
    return { ...state, ...joining, busy: null, error: failure };
  }
  if (event.type === 'cancelled') return { ...state, busy: null };
  if (event.type === 'done') {
    // After the right code the session changes and another screen replaces this one.
    if (state.busy !== 'sending') return state;
    return {
      ...state,
      step: 'code',
      code: '',
      busy: null,
      error: null,
      resent: state.step === 'code',
    };
  }
  if (state.busy) return state;
  switch (event.type) {
    case 'email':
      return { ...state, email: event.value, error: null, join: null };
    case 'code':
      return {
        ...state,
        code: event.value.replace(/\D/g, '').slice(0, CODE_LENGTH),
        error: null,
      };
    case 'submit': {
      if (state.step === 'code') {
        return state.code.length === CODE_LENGTH
          ? { ...state, busy: 'verifying', error: null, resent: false }
          : { ...state, error: { kind: 'incompleteCode' } };
      }
      const email = state.email.trim();
      return EMAIL.test(email)
        ? { ...state, email, busy: 'sending', error: null }
        : { ...state, error: { kind: 'invalidEmail' } };
    }
    case 'google':
      return { ...state, busy: 'google', error: null, join: null };
    case 'resend':
      return { ...state, busy: 'sending', error: null, resent: false };
    case 'haveCode':
      return { ...state, step: 'code', code: '', error: null, resent: false };
    case 'changeEmail':
      return { ...state, step: 'email', code: '', error: null, resent: false };
  }
}

/** Turns an error of the accounts client into what the screen can explain. */
export function toFailure(error: { status?: number; code?: string; retryAfter?: number }): Failure {
  if (error.code === 'UNDERAGE_BLOCKED') return { kind: 'blocked' };
  if (error.code === 'SUSPENDED') return { kind: 'suspended' };
  if (error.code === 'INVALID_OTP') return { kind: 'wrongCode' };
  if (error.code === 'OTP_EXPIRED') return { kind: 'expiredCode' };
  if (error.code === 'TOO_MANY_ATTEMPTS') return { kind: 'tooManyAttempts' };
  if (error.status === 429) {
    return error.retryAfter === undefined
      ? { kind: 'tooMany' }
      : { kind: 'tooMany', retryAfter: error.retryAfter };
  }
  return { kind: 'offline' };
}

export function waitText(seconds: number): { unit: 'seconds' | 'minutes'; count: number } {
  return seconds <= 60
    ? { unit: 'seconds', count: seconds }
    : { unit: 'minutes', count: Math.ceil(seconds / 60) };
}
