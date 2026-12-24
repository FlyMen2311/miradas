import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApns } from '../src/modules/notices/adapters/apns';
import { createFcm } from '../src/modules/notices/adapters/fcm';
import type { Sender } from '../src/modules/notices/application/ports';
import { pushOf } from '../src/modules/notices/domain/notice';
import { testConfig } from './config';
import { startPushServices } from './push-services';

const push = pushOf({
  kind: 'message',
  about: '5e0c2f0e-6f1c-4c39-9f0d-1f1c5e8a7b10',
  expiresAt: new Date(Date.now() + 60_000),
});

describe('sending a notice', () => {
  let services: Awaited<ReturnType<typeof startPushServices>>;
  let fcm: Sender;
  let apns: Sender & { close(): void };

  beforeAll(async () => {
    services = await startPushServices();
    const config = testConfig(services.config);
    fcm = createFcm(config) as Sender;
    apns = createApns(config) as typeof apns;
  });

  beforeEach(() => {
    services.received.length = 0;
  });

  afterAll(async () => {
    apns?.close();
    await services?.stop();
  });

  it('needs credentials: without them there is nobody to send it', () => {
    expect(createFcm(testConfig())).toBeNull();
    expect(createApns(testConfig())).toBeNull();
  });

  it('to Android: at once, in its channel, in the place of the one before, and only while it makes sense', async () => {
    expect(await fcm.send('a', push)).toBe('sent');
    expect(await fcm.send('b', push)).toBe('sent');
    expect(services.accounts()).toBe(1);
    expect(services.received[0]).toMatchObject({
      token: 'a',
      text: 'Tienes un mensaje nuevo',
      tag: push.tag,
      data: { kind: 'message', chat: push.data.chat },
      headers: {
        priority: 'high',
        collapse_key: 'messages',
        ttl: expect.stringMatching(/^(59|60)s$/),
        notification: { channel_id: 'messages' },
      },
    });
  });

  it('to iPhone: the same', async () => {
    expect(await apns.send('a', push)).toBe('sent');
    expect(services.received[0]).toMatchObject({
      token: 'a',
      text: 'Tienes un mensaje nuevo',
      tag: push.tag,
      data: { kind: 'message', chat: push.data.chat },
      headers: {
        'apns-topic': 'app.miradas',
        'apns-push-type': 'alert',
        'apns-priority': '10',
        'apns-expiration': String(Math.floor(push.expiresAt.getTime() / 1000)),
      },
    });
  });

  it('takes one away without a word', async () => {
    expect(await fcm.withdraw('a', push.tag)).toBe('sent');
    expect(await apns.withdraw('a', push.tag)).toBe('sent');
    expect(services.received.map(({ text, data }) => ({ text, data }))).toEqual([
      { text: undefined, data: { withdraw: push.tag } },
      { text: undefined, data: { withdraw: push.tag } },
    ]);
  });

  it.each([
    ['Android', () => fcm],
    ['iPhone', () => apns],
  ])(
    '%s: says when the phone is gone, when it is refused, and fails when the service does',
    async (_, sender) => {
      services.mood('gone', 'gone');
      services.mood('refused', 'refused');
      services.mood('down', 'down');
      expect(await sender().send('gone', push)).toBe('gone');
      expect(await sender().send('refused', push)).toBe('refused');
      await expect(sender().send('down', push)).rejects.toThrow('503');
      expect(services.received).toEqual([]);
    },
  );

  it('connects to Apple again after being hung up', async () => {
    await apns.send('a', push);
    services.hangUp();
    await new Promise((done) => setTimeout(done, 50));
    expect(await apns.send('a', push)).toBe('sent');
  });

  it('fails, and the process goes on, when nobody answers', async () => {
    const nobody = testConfig({
      ...services.config,
      FCM_URL: 'http://127.0.0.1:1',
      APNS_URL: 'http://127.0.0.1:1',
    });
    await expect(createFcm(nobody)?.send('a', push)).rejects.toThrow();
    await expect(createApns(nobody)?.send('a', push)).rejects.toThrow('Apple did not answer');
  });
});
