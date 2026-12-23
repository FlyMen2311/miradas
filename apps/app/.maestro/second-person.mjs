// Other people for the end-to-end run (spec 003, research D14): they use the API as the app does, stay where the
// emulator is, and it ends well once each has met somebody. The 5 minutes are the real ones.
// With a fourth part, spec 004: `look` looks at whoever they meet, and `talk` waits for a look and accepts it.
// Spec 005: it then writes first, answers what it is told and undoes the contact when it hears goodbye.
// Spec 006: `ready` only signs up, with the second chance on. Meeting again takes over half an hour, so the run notes it
// in the database, and the server does the rest.
// Usage: node second-person.mjs Ana:woman:non_binary Cleo:woman:non_binary:look Dora:woman:non_binary:talk
import { readFile } from 'node:fs/promises';

const API = 'http://127.0.0.1:3100/v1';
const MAILBOX = 'http://127.0.0.1:8035/api/v1';
const PLACE = { latitude: 40.4169, longitude: -3.70345, accuracy: 10 };
const EVERY_MS = 20_000;
const LIMIT_MS = 9 * 60_000;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function call(path, { method = 'GET', cookie, body } = {}) {
  const form = body instanceof FormData;
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      origin: 'http://127.0.0.1:3100',
      ...(cookie ? { cookie } : {}),
      ...(body && !form ? { 'content-type': 'application/json' } : {}),
    },
    ...(body ? { body: form ? body : JSON.stringify(body) } : {}),
  });
  if (!response.ok)
    throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`);
  return response;
}

async function codeFor(email) {
  for (let tries = 0; tries < 20; tries += 1) {
    const { messages } = await (await fetch(`${MAILBOX}/search?query=to:${email}`)).json();
    if (messages[0]) {
      const mail = await (await fetch(`${MAILBOX}/message/${messages[0].ID}`)).json();
      return mail.Text.match(/\b\d{6}\b/)[0];
    }
    await wait(500);
  }
  throw new Error(`No code reached ${email}`);
}

async function signUp(name, gender, seeks) {
  const email = `${name.toLowerCase()}-${Date.now()}@example.com`;
  const post = (path, body) => call(`/auth${path}`, { method: 'POST', body });
  await post('/email-otp/send-verification-otp', { email, type: 'sign-in' });
  const signedIn = await post('/sign-in/email-otp', { email, otp: await codeFor(email) });
  const cookie = signedIn.headers.getSetCookie()[0].split(';')[0];
  const put = (path, body) => call(`/me${path}`, { method: 'PUT', cookie, body });
  await put('/birth-date', { birthDate: '1992-03-01' });
  await put('/profile', { name, gender });
  await put('/seeks', { seeks: [seeks], consentVersion: '2026-12-22' });
  await put('/age-range', { min: 18, max: 99 });
  const photo = new FormData();
  const file = await readFile(new URL('photo.jpg', import.meta.url));
  photo.set('photo', new Blob([file], { type: 'image/jpeg' }), 'photo.jpg');
  await put('/photo', photo);
  // Nobody can be visible before the filter has published it.
  for (let tries = 0; tries < 60; tries += 1) {
    const { newPhoto } = await (await call('/me', { cookie })).json();
    if (!newPhoto) return cookie;
    if (newPhoto.state !== 'checking') throw new Error(`${name}'s photo: ${newPhoto.state}`);
    await wait(1_000);
  }
  throw new Error(`${name}'s photo was not checked in a minute`);
}

async function lookAt(name, cookie, { id }) {
  await call(`/nearby/${id}/look`, { method: 'PUT', cookie, body: { when: 'now' } });
  process.stdout.write(`${name} has looked\n`);
}

async function acceptOne(name, cookie) {
  for (const end = Date.now() + LIMIT_MS; Date.now() < end; await wait(1_000)) {
    const { people } = await (await call('/looks/received', { cookie })).json();
    if (people[0]) {
      await call(`/looks/received/${people[0].id}/acceptance`, { method: 'PUT', cookie });
      process.stdout.write(`${name} has accepted\n`);
      return;
    }
  }
  throw new Error(`Nobody has looked at ${name}`);
}

async function say(cookie, id, text) {
  const path = `/chats/${id}/messages/${crypto.randomUUID()}`;
  await call(path, { method: 'PUT', cookie, body: { text } });
}

async function hears(name, cookie, id, text) {
  for (const end = Date.now() + LIMIT_MS; Date.now() < end; await wait(1_000)) {
    const { messages } = await (await call(`/chats/${id}/messages`, { cookie })).json();
    if (messages.some((one) => !one.mine && one.text === text)) return;
  }
  throw new Error(`${name} has not been told: ${text}`);
}

async function talk(name, cookie) {
  const { chats } = await (await call('/chats', { cookie })).json();
  const { id } = chats[0];
  await say(cookie, id, `Hola, soy ${name}`);
  await hears(name, cookie, id, `Hola ${name}`);
  await say(cookie, id, 'Encantada');
  await hears(name, cookie, id, 'Hasta luego');
  await call(`/chats/${id}`, { method: 'DELETE', cookie });
  process.stdout.write(`${name} has talked and gone\n`);
}

async function stayUntilMet(person) {
  const [name, gender, seeks, then] = person.split(':');
  const cookie = await signUp(name, gender, seeks);
  if (then === 'ready') {
    await call('/me/profile', { method: 'PUT', cookie, body: { secondChance: true } });
    return;
  }
  const started = await call('/visibility', { method: 'POST', cookie, body: { minutes: 30 } });
  const { id: visibilityId } = await started.json();
  process.stdout.write(`${name} is visible\n`);
  try {
    for (const end = Date.now() + LIMIT_MS; Date.now() < end; await wait(EVERY_MS)) {
      const body = { ...PLACE, visibilityId, simulated: false };
      await call('/visibility/position', { method: 'PUT', cookie, body });
      const { people } = await (await call('/nearby', { cookie })).json();
      if (people.length > 0) {
        process.stdout.write(`${name} has met ${people.map((met) => met.name).join(', ')}\n`);
        if (then === 'look') await lookAt(name, cookie, people[0]);
        if (then === 'talk') {
          await acceptOne(name, cookie);
          await talk(name, cookie);
        }
        return;
      }
    }
    throw new Error(`${name} has met nobody`);
  } finally {
    await call('/visibility', { method: 'DELETE', cookie });
  }
}

await Promise.all(process.argv.slice(2).map(stayUntilMet));
