import { createPrivateKey } from 'node:crypto';
import type { Config } from '../../../config/env';
import { signedToken } from '../../../signed-token';
import type { Apple } from '../application/ports';

const APPLE_URL = 'https://appleid.apple.com';
const LIMIT_MS = 10_000;

/** Apple's token service, or null on a server without its keys. */
export function createApple(config: Config): Apple | null {
  const { APPLE_BUNDLE_ID: bundle, APPLE_TEAM_ID: team, APPLE_KEY_ID: keyId } = config;
  if (!bundle || !team || !keyId || !config.APPLE_PRIVATE_KEY) return null;
  const key = createPrivateKey(config.APPLE_PRIVATE_KEY);

  /** Apple's «client secret»: a token signed for each request, so there is none to renew (research D2). */
  const secret = () => {
    const iat = Math.floor(Date.now() / 1000);
    const claims = { iss: team, iat, exp: iat + 300, aud: APPLE_URL, sub: bundle };
    return signedToken('ES256', key, { kid: keyId }, claims);
  };
  const post = (path: string, fields: Record<string, string>) =>
    fetch(`${APPLE_URL}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: bundle,
        client_secret: secret(),
        ...fields,
      }).toString(),
      signal: AbortSignal.timeout(LIMIT_MS),
    });

  return {
    async exchange(code) {
      const response = await post('/auth/token', { grant_type: 'authorization_code', code });
      if (response.status === 400) return null;
      if (!response.ok) throw new Error(`Apple answered ${response.status}`);
      const body = (await response.json()) as { refresh_token?: unknown };
      return typeof body.refresh_token === 'string' ? body.refresh_token : null;
    },
    async revoke(refreshToken) {
      const response = await post('/auth/revoke', {
        token: refreshToken,
        token_type_hint: 'refresh_token',
      });
      if (!response.ok) throw new Error(`Apple answered ${response.status}`);
    },
  };
}
