import { createPrivateKey } from 'node:crypto';
import { type ClientHttp2Session, connect } from 'node:http2';
import type { Config } from '../../../config/env';
import { signedToken } from '../../../signed-token';
import type { Outcome, Sender } from '../application/ports';

const LIMIT_MS = 10_000;
/** Apple wants each one used between 20 and 60 minutes. */
const TOKEN_MS = 40 * 60_000;
const DAY_S = 24 * 3600;

/** Apple's service for iPhone (research D1), or null on a server without its key. */
export function createApns(config: Config): (Sender & { close(): void }) | null {
  const { APNS_KEY_ID: kid, APNS_PRIVATE_KEY: pem, APPLE_TEAM_ID: iss, APPLE_BUNDLE_ID } = config;
  if (!kid || !pem || !iss || !APPLE_BUNDLE_ID) return null;
  const topic = APPLE_BUNDLE_ID;
  const key = createPrivateKey(pem);
  let ours: { token: string; until: number } | undefined;
  let session: ClientHttp2Session | undefined;

  const token = () => {
    if (!ours || ours.until <= Date.now()) {
      const iat = Math.floor(Date.now() / 1000);
      ours = {
        token: signedToken('ES256', key, { kid }, { iss, iat }),
        until: Date.now() + TOKEN_MS,
      };
    }
    return ours.token;
  };

  /** One connection for all, as Apple asks, opened again if it was closed. */
  const connection = () => {
    if (!session || session.closed || session.destroyed) {
      const opened = connect(config.APNS_URL);
      // Whoever is waiting for an answer gets the error; without this, the process would end.
      opened.on('error', () => opened.destroy());
      opened.on('goaway', () => opened.close());
      opened.unref();
      session = opened;
    }
    return session;
  };

  const post = (phone: string, headers: Record<string, string>, body: object) =>
    new Promise<Outcome>((resolve, reject) => {
      const request = connection().request({
        ':method': 'POST',
        ':path': `/3/device/${phone}`,
        authorization: `bearer ${token()}`,
        'apns-topic': topic,
        ...headers,
      });
      let status = 0;
      let said = '';
      request.setEncoding('utf8');
      request.setTimeout(LIMIT_MS, () => request.destroy(new Error('Apple did not answer')));
      request.on('response', (answer) => {
        status = Number(answer[':status']);
      });
      request.on('data', (part: string) => {
        said += part;
      });
      request.on('error', () => reject(new Error('Apple did not answer')));
      request.on('close', () => {
        if (status === 200) resolve('sent');
        else if (status === 410 || said.includes('"BadDeviceToken"')) resolve('gone');
        else if (status === 400 || status === 413) resolve('refused');
        else {
          if (status === 403) ours = undefined;
          reject(new Error(status ? `Apple answered ${status}` : 'Apple did not answer'));
        }
      });
      request.end(JSON.stringify(body));
    });

  return {
    send: (phone, push) =>
      post(
        phone,
        {
          'apns-push-type': 'alert',
          'apns-priority': '10',
          'apns-expiration': String(Math.floor(push.expiresAt.getTime() / 1000)),
          'apns-collapse-id': push.tag,
        },
        { aps: { alert: { title: push.text }, sound: 'default' }, body: push.data },
      ),
    withdraw: (phone, tag) =>
      post(
        phone,
        {
          'apns-push-type': 'background',
          'apns-priority': '5',
          'apns-expiration': String(Math.floor(Date.now() / 1000) + DAY_S),
        },
        { aps: { 'content-available': 1 }, body: { withdraw: tag } },
      ),
    close: () => session?.destroy(),
  };
}
