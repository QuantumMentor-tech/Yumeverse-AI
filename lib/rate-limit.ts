import { redisKey, withRedis } from "@/lib/redis/client";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface RateLimiter {
  check(key: string): Promise<RateLimitResult>;
}

export class InMemorySlidingWindowLimiter implements RateLimiter {
  private readonly timestamps = new Map<string, number[]>();
  private readonly limit: number;
  private readonly windowMs: number;

  constructor(limit: number = 30, windowMs: number = 60_000) {
    this.limit = limit;
    this.windowMs = windowMs;
  }

  async check(key: string): Promise<RateLimitResult> {
    const now = Date.now();
    const cutoff = now - this.windowMs;
    const existing = (this.timestamps.get(key) ?? []).filter((t) => t > cutoff);

    if (existing.length >= this.limit) {
      const oldest = existing[0] ?? now;
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((oldest + this.windowMs - now) / 1000)
      );
      this.timestamps.set(key, existing);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds,
      };
    }

    existing.push(now);
    this.timestamps.set(key, existing);

    return {
      allowed: true,
      remaining: Math.max(0, this.limit - existing.length),
      retryAfterSeconds: 0,
    };
  }
}

const SLIDING_WINDOW_LUA = `
local key = KEYS[1]
local now = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
local member = ARGV[4]

redis.call('ZREMRANGEBYSCORE', key, '-inf', now - window)
local count = redis.call('ZCARD', key)
if count >= limit then
  local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
  local oldestTs = tonumber(oldest[2]) or now
  local retrySec = math.max(1, math.ceil((oldestTs + window - now) / 1000))
  return {0, 0, retrySec}
end

redis.call('ZADD', key, now, member)
redis.call('PEXPIRE', key, window)
return {1, limit - count - 1, 0}
`;

export class RedisSlidingWindowLimiter implements RateLimiter {
  private readonly limit: number;
  private readonly windowMs: number;
  private readonly prefix: string;
  private readonly fallback: InMemorySlidingWindowLimiter;

  constructor(
    limit: number = 30,
    windowMs: number = 60_000,
    prefix: string = "rl"
  ) {
    this.limit = limit;
    this.windowMs = windowMs;
    this.prefix = prefix;
    // Mandatory 50% cap fallback when Redis is unreachable (never fail open)
    this.fallback = new InMemorySlidingWindowLimiter(
      Math.max(1, Math.floor(limit * 0.5)),
      windowMs
    );
  }

  async check(key: string): Promise<RateLimitResult> {
    const namespaced = redisKey(this.prefix, key);
    const now = Date.now();
    const member = `${now}:${Math.random().toString(36).slice(2, 10)}`;

    const res = await withRedis(async (client) => {
      const raw = (await client.eval(
        SLIDING_WINDOW_LUA,
        1,
        namespaced,
        String(now),
        String(this.windowMs),
        String(this.limit),
        member
      )) as [number, number, number];
      return {
        allowed: Number(raw[0]) === 1,
        remaining: Number(raw[1]),
        retryAfterSeconds: Number(raw[2]),
      };
    });

    if (res.ok) {
      return res.value;
    }

    return this.fallback.check(key);
  }
}

export const chatRateLimiter: RateLimiter = new RedisSlidingWindowLimiter(
  30,
  60_000,
  "chat"
);
