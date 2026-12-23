import { DrizzleModerators } from '../src/modules/moderation/adapters/drizzle-moderators';
import { codeAt } from '../src/modules/moderation/adapters/totp';
import { MODERATORS } from '../src/modules/moderation/application/ports';
import type { Account, startMeetingApp } from './meeting-app';

type Api = Awaited<ReturnType<typeof startMeetingApp>>;

/** Someone who moderates, already in, and what they can ask of the pages. */
export async function startModerator(api: Api, email: string) {
  const account: Account = await api.person(email, 'Moderadora');
  const address = await api.app
    .get<DrizzleModerators>(MODERATORS, { strict: false })
    .authorize(email);
  const secret = new URL(address ?? '').searchParams.get('secret') ?? '';
  const form = (url: string, fields: Record<string, string>, cookie = '') =>
    api.app.inject({
      method: 'POST',
      url,
      headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
      payload: new URLSearchParams(fields).toString(),
    });
  const { code } = (await api.send(account, 'POST', '/me/moderation-code')).json();
  const opened = await form('/entrar', { code, second: codeAt(secret, new Date()) });
  const cookie = String(opened.headers['set-cookie']).split(';')[0] ?? '';
  return {
    account,
    get: (path = '') => api.app.inject({ url: `/moderacion${path}`, headers: { cookie } }),
    post: (path: string, fields: Record<string, string>) =>
      form(`/moderacion${path}`, fields, cookie),
  };
}
