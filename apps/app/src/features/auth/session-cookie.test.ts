import { describe, expect, it } from 'vitest';
import { withSession } from './session-cookie';

const request = () => new Request('http://api.invalid/v1/me');

describe('the session on the requests of the API client', () => {
  it('travels as a cookie', async () => {
    const sent = await withSession(async () => 'better-auth.session_token=abc')(request());
    expect(sent.headers.get('cookie')).toBe('better-auth.session_token=abc');
  });

  it('adds nothing when there is none', async () => {
    const sent = await withSession(async () => '')(request());
    expect(sent.headers.has('cookie')).toBe(false);
  });
});
