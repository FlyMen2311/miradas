import { Inject, Injectable } from '@nestjs/common';
import type Valkey from 'iovalkey';
import { VALKEY } from '../../../valkey/valkey.module';
import { Unavailable, type VisibilityStore } from '../application/ports';
import { TOGETHER, type Verdict } from '../domain/position';
import type { Position, Visibility } from '../domain/visibility';

/** With no news from anyone the whole index goes, even if this API is not running to clean it (FR-007). */
const INDEX_SECONDS = 15 * 60;

// Keys (data-model.md). Every time compared here is the API's; the expiries only clean up.
const FORGET = `
local function forgetPlace(user)
  for _, other in ipairs(redis.call('SMEMBERS', 'pairs:' .. user)) do
    redis.call('DEL', 'together:' .. user .. ':' .. other, 'together:' .. other .. ':' .. user)
    redis.call('SREM', 'pairs:' .. other, user)
  end
  redis.call('DEL', 'pairs:' .. user, 'jumped:' .. user)
  redis.call('ZREM', 'geo', user)
  redis.call('ZREM', 'seen', user)
end
local function forget(user)
  forgetPlace(user)
  redis.call('DEL', 'visible:' .. user, 'sent:' .. user)
end
`;

const HIDE = `${FORGET} forget(ARGV[1])`;

const START = `${FORGET}
forget(ARGV[1])
redis.call('SET', 'visible:' .. ARGV[1], ARGV[2], 'PXAT', ARGV[3])
`;

// user, turn, now, least time between two
const ARRIVE = `
if redis.call('GET', 'visible:' .. ARGV[1]) ~= ARGV[2] then return 'ended' end
local sent = redis.call('GET', 'sent:' .. ARGV[1])
if sent and tonumber(ARGV[3]) - tonumber(sent) < tonumber(ARGV[4]) then return 'too soon' end
redis.call('SET', 'sent:' .. ARGV[1], ARGV[3], 'PX', ARGV[4])
local at = redis.call('ZSCORE', 'seen', ARGV[1])
local place = redis.call('GEOPOS', 'geo', ARGV[1])[1]
if not at or not place then return {} end
return { place[1], place[2], at, redis.call('EXISTS', 'jumped:' .. ARGV[1]) }
`;

// user, turn, how long. Whoever makes positions up stays visible to themselves and is nowhere for the others.
const DISTRUST = `${FORGET}
if redis.call('GET', 'visible:' .. ARGV[1]) ~= ARGV[2] then return end
forgetPlace(ARGV[1])
redis.call('SET', 'distrust:' .. ARGV[1], 1, 'PX', ARGV[3])
`;

// user, turn, how long
const JUMPED = `
if redis.call('GET', 'visible:' .. ARGV[1]) ~= ARGV[2] then return end
redis.call('SET', 'jumped:' .. ARGV[1], 1, 'PX', ARGV[3])
`;

// The turn is checked again and the position written in one step: one that arrives late cannot bring back who has hidden.
// user, turn, longitude, latitude, now, index's life, radius, people, fresh, gap, stay
const PLACE = `
local user, now = ARGV[1], tonumber(ARGV[5])
if redis.call('GET', 'visible:' .. user) ~= ARGV[2] then return {} end
if redis.call('EXISTS', 'distrust:' .. user) == 1 then return {} end
redis.call('GEOADD', 'geo', ARGV[3], ARGV[4], user)
redis.call('ZADD', 'seen', ARGV[5], user)
redis.call('EXPIRE', 'geo', ARGV[6])
redis.call('EXPIRE', 'seen', ARGV[6])
redis.call('DEL', 'jumped:' .. user)
local near = redis.call('GEOSEARCH', 'geo', 'FROMLONLAT', ARGV[3], ARGV[4],
  'BYRADIUS', ARGV[7], 'm', 'ASC', 'COUNT', tonumber(ARGV[8]) + 1)
local met = {}
for _, other in ipairs(near) do
  local seen = tonumber(redis.call('ZSCORE', 'seen', other) or 0)
  if other ~= user and now - seen < tonumber(ARGV[9])
    and redis.call('EXISTS', 'visible:' .. other) == 1 then
    local key = 'together:' .. (user < other and user .. ':' .. other or other .. ':' .. user)
    local stay = redis.call('HMGET', key, 'since', 'last')
    local since = now
    if stay[1] and now - tonumber(stay[2]) < tonumber(ARGV[10]) then since = tonumber(stay[1]) end
    if now - since >= tonumber(ARGV[11]) then
      met[#met + 1] = other
      since = now
    end
    redis.call('HSET', key, 'since', string.format('%.0f', since), 'last', ARGV[5])
    redis.call('PEXPIRE', key, ARGV[10])
    redis.call('SADD', 'pairs:' .. user, other)
    redis.call('SADD', 'pairs:' .. other, user)
    redis.call('EXPIRE', 'pairs:' .. user, ARGV[6])
    redis.call('EXPIRE', 'pairs:' .. other, ARGV[6])
  end
end
return met
`;

const FORGET_SILENT = `
for _, user in ipairs(redis.call('ZRANGEBYSCORE', 'seen', '-inf', '(' .. ARGV[1])) do
  redis.call('ZREM', 'geo', user)
  redis.call('ZREM', 'seen', user)
end
`;

@Injectable()
export class ValkeyVisibilityStore implements VisibilityStore {
  constructor(@Inject(VALKEY) private readonly valkey: Valkey) {}

  async start(userId: string, { id, until }: Visibility): Promise<void> {
    await this.run(START, userId, id, until.getTime());
  }

  async read(userId: string): Promise<Visibility | null> {
    const key = `visible:${userId}`;
    const answers = await reached(this.valkey.multi().get(key).pexpiretime(key).exec());
    const [id, until] = (answers ?? []).map(([, value]) => value);
    return typeof id === 'string' ? { id, until: new Date(Number(until)) } : null;
  }

  async hide(userId: string): Promise<void> {
    await this.run(HIDE, userId);
  }

  async arrive(userId: string, visibilityId: string, now: Date) {
    const answer = await this.run(ARRIVE, userId, visibilityId, now.getTime(), TOGETHER.betweenMs);
    if (answer === 'ended' || answer === 'too soon') return answer;
    const [longitude, latitude, at, jumped] = (answer as (string | number)[]).map(Number);
    if (longitude === undefined || latitude === undefined || at === undefined) {
      return { last: null };
    }
    return { last: { longitude, latitude, at: new Date(at), jumped: jumped === 1 } };
  }

  async place(userId: string, position: Position, verdict: Verdict, now: Date): Promise<string[]> {
    const { visibilityId, longitude, latitude } = position;
    if (verdict === 'imprecise') return [];
    if (verdict !== 'good') {
      const script = verdict === 'false' ? DISTRUST : JUMPED;
      await this.run(script, userId, visibilityId, TOGETHER.distrustMs);
      return [];
    }
    const met = await this.run(
      PLACE,
      userId,
      visibilityId,
      longitude,
      latitude,
      now.getTime(),
      INDEX_SECONDS,
      TOGETHER.radius,
      TOGETHER.people,
      TOGETHER.freshMs,
      TOGETHER.gapMs,
      TOGETHER.stayMs,
    );
    return met as string[];
  }

  async visibleAmong(ids: string[]): Promise<Set<string>> {
    const turns = await reached(this.valkey.mget(ids.map((id) => `visible:${id}`)));
    return new Set(ids.filter((_, at) => turns[at] !== null));
  }

  async togetherNow(pairs: [string, string][]): Promise<boolean[]> {
    if (pairs.length === 0) return [];
    // The key says them in the store's own order, and ends by itself when they stop being seen together.
    const pipeline = this.valkey.pipeline();
    for (const [a, b] of pairs) pipeline.exists(`together:${a}:${b}`, `together:${b}:${a}`);
    const answers = (await reached(pipeline.exec())) ?? [];
    return pairs.map((_, at) => {
      const [error, found] = answers[at] ?? [new Error()];
      if (error) throw new Unavailable('The position store does not answer');
      return found === 1;
    });
  }

  async forgetSilent(before: Date): Promise<void> {
    await this.run(FORGET_SILENT, before.getTime());
  }

  private run(script: string, ...args: (string | number)[]): Promise<unknown> {
    return reached(this.valkey.eval(script, 0, ...args));
  }
}

/** The client's own error is dropped: it carries the command, and with it the position. */
async function reached<T>(answer: Promise<T>): Promise<T> {
  try {
    return await answer;
  } catch {
    throw new Unavailable('The position store does not answer');
  }
}
