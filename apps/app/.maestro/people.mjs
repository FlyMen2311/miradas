// Accounts for the end-to-end run, opened through the API as the app does.
import { readFile } from 'node:fs/promises';

export const SERVER = 'http://127.0.0.1:3100';
const API = `${SERVER}/v1`;
const MAILBOX = 'http://127.0.0.1:8035/api/v1';

export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function call(path, { method = 'GET', cookie, body } = {}) {
  const form = body instanceof FormData;
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      origin: SERVER,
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

export async function signUp(name, gender, seeks) {
  const email = `${name.toLowerCase()}-${Date.now()}@example.com`;
  const post = (path, body) => call(`/auth${path}`, { method: 'POST', body });
  await post('/email-otp/send-verification-otp', { email, type: 'sign-in' });
  const signedIn = await post('/sign-in/email-otp', { email, otp: await codeFor(email) });
  const cookie = signedIn.headers.getSetCookie()[0].split(';')[0];
  const put = (path, body) => call(`/me${path}`, { method: 'PUT', cookie, body });
  await put('/rules', { version: 1 });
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
    if (!newPhoto) return { cookie, email };
    if (newPhoto.state !== 'checking') throw new Error(`${name}'s photo: ${newPhoto.state}`);
    await wait(1_000);
  }
  throw new Error(`${name}'s photo was not checked in a minute`);
}
