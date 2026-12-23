// Google's and Apple's services for tests, on this machine: they check what is signed and answer as theirs do.
import { createPublicKey, generateKeyPairSync, verify } from 'node:crypto';
import { createServer } from 'node:http';
import {
  createServer as createHttp2Server,
  type ServerHttp2Session,
  type ServerHttp2Stream,
} from 'node:http2';
import type { AddressInfo } from 'node:net';
import type { Config } from '../src/config/env';

type Claims = Record<string, unknown>;
export type Received = {
  token: string;
  /** What a person would read; nothing for one that only takes another away. */
  text?: string;
  tag?: string;
  data: Record<string, string>;
  /** Everything that left our server, to look for what should not have. */
  raw: string;
  headers: Record<string, unknown>;
};
/** How the service behaves with a phone: as if it were gone, or down. */
type Mood = 'gone' | 'down' | 'refused';

const pem = {
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
} as const;

function claimsOf(token: string, publicKey: string): Claims | null {
  const [header = '', claims = '', signature = ''] = token.split('.');
  const key = createPublicKey(publicKey);
  const ec = key.asymmetricKeyType === 'ec' ? { dsaEncoding: 'ieee-p1363' as const } : {};
  const valid = verify(
    'sha256',
    Buffer.from(`${header}.${claims}`),
    { key, ...ec },
    Buffer.from(signature, 'base64url'),
  );
  return valid ? JSON.parse(Buffer.from(claims, 'base64url').toString()) : null;
}

export async function startPushServices() {
  const google = generateKeyPairSync('rsa', { modulusLength: 2048, ...pem });
  const apple = generateKeyPairSync('ec', { namedCurve: 'P-256', ...pem });
  const received: Received[] = [];
  const moods = new Map<string, Mood>();
  let accounts = 0;
  let meanwhile: (() => Promise<unknown>) | undefined;

  const fcm = createServer(async (request, response) => {
    let body = '';
    for await (const part of request) body += part;
    const answer = (status: number, value: object) =>
      response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(value));
    if (request.url === '/token') {
      const claims = claimsOf(new URLSearchParams(body).get('assertion') ?? '', google.publicKey);
      if (claims?.iss !== 'server@test' || claims.aud !== `${fcmUrl}/token`) return answer(400, {});
      accounts += 1;
      return answer(200, { access_token: 'access', expires_in: 3600 });
    }
    if (
      request.headers.authorization !== 'Bearer access' ||
      request.url !== '/v1/projects/test/messages:send'
    ) {
      return answer(401, {});
    }
    const { message } = JSON.parse(body);
    const mood = moods.get(message.token);
    if (mood === 'gone') {
      return answer(404, { error: { details: [{ errorCode: 'UNREGISTERED' }] } });
    }
    if (mood === 'down') return answer(503, {});
    if (mood === 'refused') return answer(400, {});
    await meanwhile?.();
    received.push({
      token: message.token,
      text: message.android.notification?.title,
      tag: message.android.notification?.tag,
      data: message.data,
      raw: body,
      headers: message.android,
    });
    return answer(200, { name: 'x' });
  });

  const sessions = new Set<ServerHttp2Session>();
  const apns = createHttp2Server();
  apns.on('session', (session) => {
    sessions.add(session);
    session.on('close', () => sessions.delete(session));
  });
  apns.on('stream', async (stream: ServerHttp2Stream, headers) => {
    let body = '';
    for await (const part of stream) body += part;
    const answer = (status: number, value?: object) => {
      stream.respond({ ':status': status });
      stream.end(value ? JSON.stringify(value) : undefined);
    };
    const claims = claimsOf(String(headers.authorization).replace('bearer ', ''), apple.publicKey);
    if (claims?.iss !== 'TEAM') return answer(403, { reason: 'InvalidProviderToken' });
    const token = String(headers[':path']).replace('/3/device/', '');
    const mood = moods.get(token);
    if (mood === 'gone') return answer(410, { reason: 'Unregistered' });
    if (mood === 'down') return answer(503);
    if (mood === 'refused') return answer(400, { reason: 'BadTopic' });
    const message = JSON.parse(body);
    received.push({
      token,
      text: message.aps.alert?.title,
      tag: headers['apns-collapse-id'] as string | undefined,
      data: message.body,
      raw: body,
      headers: { ...headers },
    });
    return answer(200);
  });

  await new Promise<void>((done) => fcm.listen(0, '127.0.0.1', done));
  await new Promise<void>((done) => apns.listen(0, '127.0.0.1', done));
  const fcmUrl = `http://127.0.0.1:${(fcm.address() as AddressInfo).port}`;
  const apnsUrl = `http://127.0.0.1:${(apns.address() as AddressInfo).port}`;

  return {
    received,
    /** How that phone's service answers from now on. */
    mood: (token: string, mood: Mood | null) =>
      mood ? moods.set(token, mood) : moods.delete(token),
    /** What else happens while Google takes its time with each one. */
    during: (happens?: () => Promise<unknown>) => {
      meanwhile = happens;
    },
    /** How many times Google was asked for access. */
    accounts: () => accounts,
    /** As when Apple closes a connection. */
    hangUp: () => {
      for (const session of sessions) session.close();
    },
    config: {
      FCM_SERVICE_ACCOUNT: {
        projectId: 'test',
        email: 'server@test',
        privateKey: google.privateKey,
      },
      FCM_URL: fcmUrl,
      GOOGLE_TOKEN_URL: `${fcmUrl}/token`,
      APPLE_BUNDLE_ID: 'app.miradas',
      APPLE_TEAM_ID: 'TEAM',
      APNS_KEY_ID: 'KEY',
      APNS_PRIVATE_KEY: apple.privateKey,
      APNS_URL: apnsUrl,
    } satisfies Partial<Config>,
    async stop() {
      for (const session of sessions) session.destroy();
      fcm.closeAllConnections();
      await Promise.all([
        new Promise((done) => fcm.close(done)),
        new Promise((done) => apns.close(done)),
      ]);
    },
  };
}
