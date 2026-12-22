import { describe, expect, it, vi } from 'vitest';
import type { GoogleAnswer } from './google';
import { withGoogle } from './with-google';

const token = { idToken: 'token', email: 'ana@example.com' };

async function enter(answer: GoogleAnswer, error: { status?: number; code?: string } | null) {
  const sessionChanged = vi.fn();
  const signIn = vi.fn(async () => ({ error }));
  const result = await withGoogle({ ask: async () => answer, signIn, sessionChanged });
  return { result, asked: signIn.mock.calls.length, changed: sessionChanged.mock.calls.length };
}

describe('entering with Google', () => {
  it('tells the app that there is a session', async () => {
    expect(await enter(token, null)).toEqual({ result: 'done', asked: 1, changed: 1 });
  });

  it('asks the server for nothing if the dialog was closed or failed', async () => {
    expect(await enter('cancelled', null)).toEqual({ result: 'cancelled', asked: 0, changed: 0 });
    expect((await enter('failed', null)).result).toEqual({ kind: 'google' });
  });

  it('offers the code when the address already has an account', async () => {
    const { result, changed } = await enter(token, { status: 401, code: 'OAUTH_LINK_ERROR' });
    expect(result).toEqual({ kind: 'notLinked', email: 'ana@example.com', idToken: 'token' });
    expect(changed).toBe(0);
  });

  it('tells a refusal from a lost connection', async () => {
    const kind = async (error: { status?: number; code?: string }) =>
      ((await enter(token, error)).result as { kind: string }).kind;
    expect(await kind({ status: 403, code: 'UNDERAGE_BLOCKED' })).toBe('blocked');
    expect(await kind({ status: 401, code: 'INVALID_TOKEN' })).toBe('google');
    expect(await kind({ status: 429 })).toBe('tooMany');
    expect(await kind({ status: 503 })).toBe('offline');
    expect(await kind({})).toBe('offline');
  });
});
