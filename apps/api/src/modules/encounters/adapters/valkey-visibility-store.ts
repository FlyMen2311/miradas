import { Inject, Injectable } from '@nestjs/common';
import type Valkey from 'iovalkey';
import { VALKEY } from '../../../valkey/valkey.module';
import { Unavailable, type VisibilityStore } from '../application/ports';
import type { Position, Visibility } from '../domain/visibility';

/** The phone sends one every 30 s; more often than this is not the app. */
const AT_LEAST_BETWEEN_MS = 10_000;
/** With no news from anyone the whole index goes, even if this API is not running to clean it (FR-007). */
const INDEX_SECONDS = 15 * 60;

// Keys (data-model.md): visible:{user}, geo, seen, together:{a}:{b}, pairs:{user}.
const FORGET = `
local function forget(user)
  for _, other in ipairs(redis.call('SMEMBERS', 'pairs:' .. user)) do
    redis.call('DEL', 'together:' .. user .. ':' .. other, 'together:' .. other .. ':' .. user)
    redis.call('SREM', 'pairs:' .. other, user)
  end
  redis.call('DEL', 'pairs:' .. user, 'visible:' .. user)
  redis.call('ZREM', 'geo', user)
  redis.call('ZREM', 'seen', user)
end
`;

const HIDE = `${FORGET} forget(ARGV[1])`;

const START = `${FORGET}
forget(ARGV[1])
redis.call('SET', 'visible:' .. ARGV[1], ARGV[2], 'PXAT', ARGV[3])
`;

// The turn is checked and the position written in one step: one that arrives late cannot bring back who has hidden.
const PLACE = `
if redis.call('GET', 'visible:' .. ARGV[1]) ~= ARGV[2] then return 'ended' end
local last = redis.call('ZSCORE', 'seen', ARGV[1])
if last and tonumber(ARGV[5]) - tonumber(last) < tonumber(ARGV[6]) then return 'too soon' end
redis.call('GEOADD', 'geo', ARGV[3], ARGV[4], ARGV[1])
redis.call('ZADD', 'seen', ARGV[5], ARGV[1])
redis.call('EXPIRE', 'geo', ARGV[7])
redis.call('EXPIRE', 'seen', ARGV[7])
return 'placed'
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

  async place(userId: string, position: Position, now: Date) {
    const { visibilityId, longitude, latitude } = position;
    const answer = await this.run(
      PLACE,
      userId,
      visibilityId,
      longitude,
      latitude,
      now.getTime(),
      AT_LEAST_BETWEEN_MS,
      INDEX_SECONDS,
    );
    return answer as 'placed' | 'ended' | 'too soon';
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
