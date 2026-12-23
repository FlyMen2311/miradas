// Other people for the end-to-end run (spec 003, research D14): they use the API as the app does, stay where the
// emulator is, and it ends well once each has met somebody. The 5 minutes are the real ones.
// With a fourth part, spec 004: `look` looks at whoever they meet, and `talk` waits for a look and accepts it.
// Spec 005: it then writes first, answers what it is told and undoes the contact when it hears goodbye.
// Spec 006: `ready` only signs up, with the second chance on. Meeting again takes over half an hour, so the run notes it
// in the database, and the server does the rest.
// Usage: node second-person.mjs Ana:woman:non_binary Cleo:woman:non_binary:look Dora:woman:non_binary:talk
import { call, signUp, wait } from './people.mjs';

const PLACE = { latitude: 40.4169, longitude: -3.70345, accuracy: 10 };
const EVERY_MS = 20_000;
const LIMIT_MS = 9 * 60_000;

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
  // Spec 007: it arrives covered.
  await say(cookie, id, 'Te voy a matar');
  await hears(name, cookie, id, 'Hasta luego');
  await call(`/chats/${id}`, { method: 'DELETE', cookie });
  process.stdout.write(`${name} has talked and gone\n`);
}

async function stayUntilMet(person) {
  const [name, gender, seeks, then] = person.split(':');
  const { cookie } = await signUp(name, gender, seeks);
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
