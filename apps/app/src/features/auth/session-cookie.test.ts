import { describe, expect, it } from 'vitest';
import { withSession } from './session-cookie';

const request = () => new Request('http://api.invalid/v1/me');

describe('the session on the requests of the API client', () => {
  it('travels as a cookie', async () => {
    const sent = await withSession(async () => 'better-auth.session_token=abc')(request());
    expect(sent.headers.get('cookie')).toBe('better-auth.session_token=abc');
  });

  it('is not read for a request that brings its own', async () => {
    const own = request();
    own.headers.set('cookie', 'own=1');
    const locked = async () => {
      throw new Error('The phone is locked');
    };
    expect((await withSession(locked)(own)).headers.get('cookie')).toBe('own=1');
  });

  it('adds nothing when there is none', async () => {
    const sent = await withSession(async () => '')(request());
    expect(sent.headers.has('cookie')).toBe(false);
  });
});
