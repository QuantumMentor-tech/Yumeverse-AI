import Redis from "ioredis";
import { logger } from "@/lib/log";

let redisInstance: Redis | null = null;
let lastFailureAt = 0;
const RETRY_COOLDOWN_MS = 10_000;

export function redisKey(...parts: string[]): string {
  const env = process.env.NODE_ENV === "production" ? "prod" : "dev";
  return `yume:${env}:${parts.join(":")}`;
}

export function getRedisClient(): Redis | null {
  const url = process.env.REDIS_URL;
  if (!url) return null;

  if (!redisInstance) {
    redisInstance = new Redis(url, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      connectTimeout: 1500,
    });

    redisInstance.on("error", () => {
      lastFailureAt = Date.now();
    });
  }

  return redisInstance;
}

export async function withRedis<T>(
  fn: (client: Redis) => Promise<T>
): Promise<{ ok: true; value: T } | { ok: false }> {
  const client = getRedisClient();
  if (!client) return { ok: false };

  if (
    lastFailureAt > 0 &&
    Date.now() - lastFailureAt < RETRY_COOLDOWN_MS &&
    client.status !== "ready"
  ) {
    return { ok: false };
  }

  try {
    if (client.status === "wait") {
      await client.connect();
    }
    const value = await fn(client);
    lastFailureAt = 0;
    return { ok: true, value };
  } catch {
    lastFailureAt = Date.now();
    logger.warn("redis_unavailable_fallback");
    return { ok: false };
  }
}

export async function checkRedisHealth(): Promise<boolean> {
  const res = await withRedis((c) => c.ping());
  return res.ok && res.value === "PONG";
}
