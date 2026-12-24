import { createPrivateKey } from 'node:crypto';
import type { Config } from '../../../config/env';
import { signedToken } from '../../../signed-token';
import type { Outcome, Sender } from '../application/ports';
import type { Push } from '../domain/notice';

const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
const LIMIT_MS = 10_000;
const HOUR_S = 3600;

const inSeconds = (until: Date) =>
  `${Math.max(0, Math.floor((until.getTime() - Date.now()) / 1000))}s`;

/** Google's service for Android (research D1), or null on a server without its account. */
export function createFcm(config: Config): Sender | null {
  const account = config.FCM_SERVICE_ACCOUNT;
  if (!account) return null;
  const key = createPrivateKey(account.privateKey);
  const audience = config.GOOGLE_TOKEN_URL;
  let access: { token: string; until: number } | undefined;

  async function accessToken(): Promise<string> {
    if (access && access.until > Date.now()) return access.token;
    const now = Math.floor(Date.now() / 1000);
    const claims = {
      iss: account?.email,
      scope: SCOPE,
      aud: audience,
      iat: now,
      exp: now + HOUR_S,
    };
    const response = await fetch(audience, {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: signedToken('RS256', key, { typ: 'JWT' }, claims),
      }),
      signal: AbortSignal.timeout(LIMIT_MS),
    });
    if (!response.ok) throw new Error(`Google answered ${response.status} to our account`);
    const body = (await response.json()) as { access_token: string; expires_in: number };
    // A minute before it ends, so that none is sent with one about to.
    access = { token: body.access_token, until: Date.now() + (body.expires_in - 60) * 1000 };
    return access.token;
  }

  async function post(message: object): Promise<Outcome> {
    const response = await fetch(
      `${config.FCM_URL}/v1/projects/${account?.projectId}/messages:send`,
      {
        method: 'POST',
        headers: {
          authorization: `Bearer ${await accessToken()}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ message }),
        signal: AbortSignal.timeout(LIMIT_MS),
      },
    );
    if (response.ok) return 'sent';
    if (response.status === 401) access = undefined;
    const said = await response.text();
    if (/"(UNREGISTERED|SENDER_ID_MISMATCH)"/.test(said)) return 'gone';
    if (response.status === 400) return 'refused';
    // Not what it says: it could repeat the phone's identifier.
    throw new Error(`Google answered ${response.status}`);
  }

  return {
    send: (token, push: Push) =>
      post({
        token,
        data: push.data,
        android: {
          priority: 'high',
          // Google keeps four at most for a phone that is off: one for each channel.
          collapse_key: push.channel,
          ttl: inSeconds(push.expiresAt),
          notification: { title: push.text, tag: push.tag, channel_id: push.channel },
        },
      }),
    withdraw: (token, tag) =>
      post({
        token,
        data: { withdraw: tag },
        android: { priority: 'normal', ttl: `${24 * HOUR_S}s` },
      }),
  };
}
