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

export const chatRateLimiter: RateLimiter = new InMemorySlidingWindowLimiter(
  30,
  60_000
);
