import { randomUUID } from 'node:crypto';

import { redis } from '../lib/redis';

const SLIDING_WINDOW_SCRIPT = `
local key = KEYS[1]
local now = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
local member = ARGV[4]

redis.call('ZREMRANGEBYSCORE', key, 0, now - window)
local count = redis.call('ZCARD', key)

if count < limit then
  redis.call('ZADD', key, now, member)
  redis.call('PEXPIRE', key, window)
  return 1
end

return 0
`;

export async function slidingWindowLimit(key: string, limit: number, windowMs: number): Promise<boolean> {
  const now = Date.now();
  const member = `${now}-${randomUUID()}`;
  const allowed = await redis.eval(SLIDING_WINDOW_SCRIPT, 1, key, now, windowMs, limit, member);
  return allowed === 1;
}
