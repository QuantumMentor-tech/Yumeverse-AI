import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RedisSlidingWindowLimiter } from "@/lib/rate-limit";
import {
  getNextUtcMidnightIso,
  getUtcDateString,
  releaseQuota,
  reserveQuota,
} from "@/lib/usage/quota";
import { computeCostUsd } from "@/lib/usage/cost";
import { LlmCircuitBreaker, computeModeFromCost } from "@/lib/usage/budget";
import {
  buildBrowseCacheKey,
  buildDetailCacheKey,
} from "@/lib/characters/cache";
import { getHashedClientIp, isJsonBodyWithinLimit } from "@/lib/usage/abuse";
import { sanitizeLogMeta } from "@/lib/log";
import { botCheckAdapter } from "@/lib/safety/botcheck";

describe("Phase 6 sustainability: limiter, quota, cost, budget, breaker", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      REDIS_URL: "", // Force in-memory 50%-cap fallback mode in unit tests
      FREE_DAILY_MESSAGES: "10",
      LLM_PRICE_INPUT_PER_1M_USD: "0.15",
      LLM_PRICE_OUTPUT_PER_1M_USD: "0.60",
      EMBEDDING_PRICE_PER_1M_USD: "0.02",
    };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("RedisSlidingWindowLimiter falls back to 50% cap when Redis is unavailable", async () => {
    const limiter = new RedisSlidingWindowLimiter(10, 60_000, "test_rl");
    // 50% of 10 = 5 allowed
    for (let i = 0; i < 5; i++) {
      const res = await limiter.check("user-1");
      expect(res.allowed).toBe(true);
    }
    const blocked = await limiter.check("user-1");
    expect(blocked.allowed).toBe(false);
  });

  it("reserveQuota and releaseQuota enforce cap, refund failures, and exempt staff", async () => {
    const userId = `u-${Date.now()}`;
    // 50% of 10 = 5 in fallback mode
    const results = await Promise.all(
      Array.from({ length: 10 }, () => reserveQuota(userId, "messages", "user"))
    );
    const allowedCount = results.filter((r) => r.allowed).length;
    expect(allowedCount).toBe(5);

    await releaseQuota(userId, "messages");
    const afterRelease = await reserveQuota(userId, "messages", "user");
    expect(afterRelease.allowed).toBe(true);

    const staffRes = await reserveQuota("staff-1", "messages", "admin");
    expect(staffRes.allowed).toBe(true);
    expect(staffRes.exempt).toBe(true);

    expect(getUtcDateString(new Date("2026-12-08T23:59:00Z"))).toBe("2026-12-08");
    expect(getNextUtcMidnightIso(new Date("2026-12-08T23:59:00Z"))).toBe(
      "2026-12-09T00:00:00.000Z"
    );
  });

  it("computes USD token cost accurately", () => {
    const cost = computeCostUsd({
      inputTokens: 1_000_000,
      outputTokens: 500_000,
      embeddingTokens: 1_000_000,
    });
    // 0.15 + 0.30 + 0.02 = 0.47
    expect(cost).toBe(0.47);
  });

  it("transitions budget guard modes at soft and hard thresholds", () => {
    expect(computeModeFromCost(3.99, 5, 0.8, 1.0)).toBe("normal");
    expect(computeModeFromCost(4.0, 5, 0.8, 1.0)).toBe("conserve");
    expect(computeModeFromCost(5.0, 5, 0.8, 1.0)).toBe("at_capacity");
  });

  it("opens LLM circuit breaker after 5 failures and recovers on half-open probe", () => {
    const breaker = new LlmCircuitBreaker(5, 60_000, 30_000);
    const t0 = 1_000_000;

    for (let i = 0; i < 5; i++) {
      expect(breaker.canExecute(t0 + i * 100)).toBe(true);
      breaker.recordFailure(t0 + i * 100);
    }

    expect(breaker.getState(t0 + 1000)).toBe("open");
    expect(breaker.canExecute(t0 + 1000)).toBe(false);

    // After 30s -> half_open allows 1 probe
    expect(breaker.canExecute(t0 + 31_000)).toBe(true);
    expect(breaker.canExecute(t0 + 31_001)).toBe(false);

    breaker.recordSuccess();
    expect(breaker.getState(t0 + 31_002)).toBe("closed");
  });

  it("isolates browse and detail cache keys by canViewMature policy flag", async () => {
    const keyGeneral = await buildBrowseCacheKey({
      adultMode: false,
      sort: "popular",
      limit: 8,
    });
    const keyMature = await buildBrowseCacheKey({
      adultMode: true,
      sort: "popular",
      limit: 8,
    });
    expect(keyGeneral).not.toBe(keyMature);
    expect(keyGeneral).toContain("mature:0");
    expect(keyMature).toContain("mature:1");

    expect(buildDetailCacheKey("abc", false)).not.toBe(
      buildDetailCacheKey("abc", true)
    );
  });

  it("hashes only trusted proxy header IP and enforces 100KB JSON size limit", () => {
    process.env.TRUSTED_PROXY_HEADER = "x-real-ip";
    const req = new Request("https://yumeverse.app/api/chat", {
      method: "POST",
      headers: {
        "x-real-ip": "203.0.113.5",
        "x-forwarded-for": "1.2.3.4",
        "content-length": "1024",
      },
    });
    const ipHash = getHashedClientIp(req);
    expect(ipHash).not.toContain("203.0.113.5");
    expect(ipHash.length).toBeGreaterThan(16);
    expect(isJsonBodyWithinLimit(req)).toBe(true);

    const bigReq = new Request("https://yumeverse.app/api/chat", {
      method: "POST",
      headers: { "content-length": String(200 * 1024) },
    });
    expect(isJsonBodyWithinLimit(bigReq)).toBe(false);
  });

  it("rejects forbidden content fields in structured logger", () => {
    expect(() => sanitizeLogMeta({ userId: "u1", latencyMs: 42 })).not.toThrow();
    for (const bad of ["content", "message", "text", "prompt", "memory"]) {
      expect(() => sanitizeLogMeta({ [bad]: "secret" })).toThrow();
    }
  });

  it("botCheckAdapter passes when BOT_CHECK_PROVIDER=none", async () => {
    process.env.BOT_CHECK_PROVIDER = "none";
    expect(await botCheckAdapter.verifyToken(undefined, "127.0.0.1")).toBe(true);
  });
});
