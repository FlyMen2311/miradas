// Whoever moderates, in the end-to-end run (spec 007): authorised by the command of the server, enters the page with a
// code of the app and another of the authenticator, and decides with its forms.
// Usage: node moderator.mjs suspend <report> | node moderator.mjs accept
import { execFileSync } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { call, SERVER, signUp } from './people.mjs';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/** RFC 6238, as an authenticator app: 6 figures every 30 seconds. */
function authenticator(secret) {
  const bits = [...secret].map((one) => LETTERS.indexOf(one).toString(2).padStart(5, '0')).join('');
  const key = Buffer.from(bits.match(/.{8}/g).map((byte) => Number.parseInt(byte, 2)));
  const turn = Buffer.alloc(8);
  turn.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const hash = createHmac('sha1', key).update(turn).digest();
  const from = hash.at(-1) & 15;
  return String((hash.readUInt32BE(from) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

/** Entering leads to the list; everything else answers with a page. */
async function page(path, { cookie = '', fields, expected = 200 } = {}) {
  const response = await fetch(`${SERVER}${path}`, {
    method: fields ? 'POST' : 'GET',
    headers: { origin: SERVER, cookie },
    redirect: 'manual',
    ...(fields ? { body: new URLSearchParams(fields) } : {}),
  });
  if (response.status !== expected) throw new Error(`${path}: ${response.status}`);
  return response;
}

async function enter() {
  const { cookie, email } = await signUp('Moderadora', 'woman', 'woman');
  const command = ['compose', 'exec', '-T', 'api', 'node', 'dist/modules/moderation/moderator.js'];
  const added = execFileSync('docker', [...command, 'add', email], { encoding: 'utf8' });
  const secret = new URL(added.match(/otpauth:\S+/)[0]).searchParams.get('secret');
  const { code } = await (await call('/me/moderation-code', { method: 'POST', cookie })).json();
  const opened = await page('/entrar', {
    expected: 303,
    fields: { code, second: authenticator(secret) },
  });
  return opened.headers.getSetCookie()[0].split(';')[0];
}

const [what, report] = process.argv.slice(2);
const cookie = await enter();
if (what === 'suspend') {
  await page(`/moderacion/denuncias/${report}`, { cookie });
  const note = 'Has insultado a otra persona.';
  const fields = { reports: report, kind: 'week', rule: 'harassment', note };
  await page(`/moderacion/denuncias/${report}`, { cookie, fields });
} else {
  const list = await (await page('/moderacion', { cookie })).text();
  const [path] = list.match(/\/moderacion\/reclamaciones\/[0-9a-f-]+/);
  const text = await (await page(path, { cookie })).text();
  if (!text.includes('No fui yo')) throw new Error('The appeal does not say what was written');
  await page(path, { cookie, fields: { verdict: 'accept', answer: 'Lo hemos revisado.' } });
}
process.stdout.write(`${what}: done\n`);
