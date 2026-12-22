// How the API holds the numbers of the plan of spec 003: 1,000 people visible, 200 of them in one place, each sending a
// position and reading «Cerca» every 30 s. 95 % of the answers have to take less than 200 ms. Takes about a minute.
// Usage, with the local stack up: node test/load.mjs
import { createHmac, randomUUID } from 'node:crypto';
import { Redis } from 'iovalkey';
import pg from 'pg';

const API = 'http://127.0.0.1:3100/v1';
const SECRET = 'local-only-session-secret-change-me-0000';
const PEOPLE = 1_000;
const TOGETHER = 200;
const ROUND_MS = 30_000;
const ROUNDS = 2;
const GOAL_MS = 200;

const db = new pg.Pool({ connectionString: 'postgres://miradas:miradas@127.0.0.1:5442/miradas' });
const valkey = new Redis('redis://127.0.0.1:6389');
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const id = (n) => `load-${n}`;

/** The first 200 in one square; each of the rest, about a kilometre from the next. */
function placeOf(n) {
  const near = { latitude: 40.4169 + (n % 14) * 0.00001, longitude: -3.7034 + (n % 15) * 0.00001 };
  const far = { latitude: 36 + (n % 40) * 0.01, longitude: -6 + Math.floor(n / 40) * 0.01 };
  return n < TOGETHER ? near : far;
}

async function clean() {
  await db.query(`delete from "user" where id like 'load-%'`);
  const keys = await valkey.keys('*load-*');
  for (let at = 0; at < keys.length; at += 1_000) await valkey.del(keys.slice(at, at + 1_000));
  const ids = Array.from({ length: PEOPLE }, (_, n) => id(n));
  await valkey.zrem('geo', ids);
  await valkey.zrem('seen', ids);
}

async function prepare() {
  const all = `from generate_series(0, ${PEOPLE - 1}) n`;
  for (const query of [
    `insert into "user" (id, name, email) select 'load-' || n, '', 'load-' || n || '@example.com' ${all}`,
    `insert into profile (user_id, name, birth_date, gender) select 'load-' || n, 'Carga', '1990-05-03', 'non_binary' ${all}`,
    `insert into preference (user_id, seeks, age_min, age_max) select 'load-' || n, '{non_binary}', 18, 99 ${all}`,
    `insert into photo (user_id, object_key, width, height, bytes) select 'load-' || n, 'load-' || n, 1, 1, 1 ${all}`,
    `insert into session (id, token, user_id, expires_at) select 'load-' || n, 'load-' || n, 'load-' || n, now() + interval '1 day' ${all}`,
  ]) {
    await db.query(query);
  }
  const people = [];
  const batch = valkey.pipeline();
  // Already more than five minutes together, so that each one completes the while with all the others: the worst case.
  const now = Date.now();
  for (let a = 0; a < TOGETHER; a += 1) {
    for (let b = a + 1; b < TOGETHER; b += 1) {
      const key = `together:${[id(a), id(b)].sort().join(':')}`;
      batch.hset(key, 'since', now - 6 * 60_000, 'last', now);
      batch.pexpire(key, 180_000);
    }
  }
  for (let n = 0; n < PEOPLE; n += 1) {
    const visibilityId = randomUUID();
    batch.set(`visible:${id(n)}`, visibilityId, 'PX', 600_000);
    const signature = createHmac('sha256', SECRET).update(id(n)).digest('base64');
    const cookie = `better-auth.session_token=${encodeURIComponent(`${id(n)}.${signature}`)}`;
    people.push({ cookie, visibilityId, place: placeOf(n) });
  }
  await batch.exec();
  return people;
}

const times = { position: [], nearby: [] };
const wrong = new Map();

async function timed(kind, expected, path, options) {
  const start = performance.now();
  const response = await fetch(`${API}${path}`, options).catch(() => null);
  await response?.arrayBuffer();
  times[kind].push(performance.now() - start);
  const status = response?.status ?? 'no answer';
  if (status !== expected)
    wrong.set(`${kind} ${status}`, (wrong.get(`${kind} ${status}`) ?? 0) + 1);
}

async function one({ cookie, visibilityId, place }, n) {
  // Spread over the round, in an order that mixes those together with the rest.
  await wait((((n * 7) % PEOPLE) / PEOPLE) * ROUND_MS);
  for (let round = 0; round < ROUNDS; round += 1) {
    const next = wait(ROUND_MS);
    await timed('position', 204, '/visibility/position', {
      method: 'PUT',
      headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify({ ...place, visibilityId, accuracy: 10, simulated: false }),
    });
    await timed('nearby', 200, '/nearby', { headers: { cookie } });
    if (round < ROUNDS - 1) await next;
  }
}

let failed = true;
try {
  await clean();
  const people = await prepare();
  await Promise.all(people.map(one));
  const { rows } = await db.query(
    `select count(*)::int as met from coincidence where person_a like 'load-%'`,
  );
  const p95 = Object.entries(times).map(([kind, list]) => {
    const sorted = list.sort((x, y) => x - y);
    const at = (share) => Math.round(sorted[Math.ceil(sorted.length * share) - 1]);
    process.stdout.write(
      `${kind}: ${sorted.length} answers, 50 % ${at(0.5)} ms, 95 % ${at(0.95)} ms, slowest ${at(1)} ms\n`,
    );
    return at(0.95);
  });
  process.stdout.write(`${rows[0].met} coincidences; unexpected: ${JSON.stringify([...wrong])}\n`);
  failed = wrong.size > 0 || rows[0].met === 0 || p95.some((ms) => ms >= GOAL_MS);
} finally {
  await clean();
  await db.end();
  valkey.disconnect();
}
process.exitCode = failed ? 1 : 0;
