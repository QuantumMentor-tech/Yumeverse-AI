import { createAdminClient } from "@/lib/supabase/server";
import { redisKey, withRedis } from "@/lib/redis/client";
import { isStaffRole, type UserRole } from "@/lib/safety/policy";

export type QuotaKind = "messages" | "regenerations" | "drafts";

export interface QuotaLimits {
  messages: number;
  regenerations: number;
  drafts: number;
}

export interface QuotaReserveResult {
  allowed: boolean;
  used: number;
  limit: number;
  resetsAt: string;
  exempt?: boolean;
}

export interface UserUsageSummary {
  date: string;
  resetsAt: string;
  exempt: boolean;
  messages: { used: number; limit: number };
  regenerations: { used: number; limit: number };
  drafts: { used: number; limit: number };
}

// 50%-cap in-memory fallback when Redis is unreachable
const memoryCounters = new Map<string, number>();

export function getUtcDateString(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function getNextUtcMidnightIso(now: Date = new Date()): string {
  const next = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() + 1,
      0,
      0,
      0,
      0
    )
  );
  return next.toISOString();
}

export function getDefaultQuotaLimits(): QuotaLimits {
  return {
    messages: Math.max(
      1,
      Number(process.env.FREE_DAILY_MESSAGES ?? "100") || 100
    ),
    regenerations: Math.max(
      1,
      Number(process.env.FREE_DAILY_REGENERATIONS ?? "40") || 40
    ),
    drafts: Math.max(1, Number(process.env.FREE_DAILY_DRAFTS ?? "10") || 10),
  };
}

export async function getEffectiveQuotaLimits(
  userId: string
): Promise<QuotaLimits> {
  const defaults = getDefaultQuotaLimits();

  try {
    const admin = createAdminClient();
    const { data: settings } = await admin
      .from("system_settings")
      .select("key, value")
      .in("key", ["quota_defaults", `quota_override:${userId}`]);

    let merged = { ...defaults };
    for (const row of settings ?? []) {
      const val = (row.value ?? {}) as Partial<QuotaLimits>;
      if (row.key === "quota_defaults") {
        merged = {
          messages: Number(val.messages) || merged.messages,
          regenerations: Number(val.regenerations) || merged.regenerations,
          drafts: Number(val.drafts) || merged.drafts,
        };
      }
      if (row.key === `quota_override:${userId}`) {
        merged = {
          messages: Number(val.messages) || merged.messages,
          regenerations: Number(val.regenerations) || merged.regenerations,
          drafts: Number(val.drafts) || merged.drafts,
        };
      }
    }
    return merged;
  } catch {
    return defaults;
  }
}

const RESERVE_LUA = `
local key = KEYS[1]
local limit = tonumber(ARGV[1])
local ttl = tonumber(ARGV[2])
local cur = tonumber(redis.call('GET', key) or '0')
if cur >= limit then
  return {0, cur}
end
local nextVal = redis.call('INCR', key)
if nextVal == 1 then
  redis.call('EXPIRE', key, ttl)
end
return {1, nextVal}
`;

const RELEASE_LUA = `
local key = KEYS[1]
local cur = tonumber(redis.call('GET', key) or '0')
if cur <= 0 then
  return 0
end
return redis.call('DECR', key)
`;

async function seedRedisCounterFromPostgres(
  userId: string,
  kind: QuotaKind,
  dateStr: string
): Promise<number> {
  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from("daily_usage")
      .select("messages, regenerations, drafts")
      .eq("user_id", userId)
      .eq("usage_date", dateStr)
      .maybeSingle();

    const initial = Number(data?.[kind] ?? 0);
    if (initial > 0) {
      const key = redisKey("quota", dateStr, userId, kind);
      await withRedis((c) => c.set(key, String(initial), "EX", 172800, "NX"));
    }
    return initial;
  } catch {
    return 0;
  }
}

export async function reserveQuota(
  userId: string,
  kind: QuotaKind,
  role: UserRole = "user",
  limitOverride?: number
): Promise<QuotaReserveResult> {
  const resetsAt = getNextUtcMidnightIso();
  if (isStaffRole(role)) {
    return { allowed: true, used: 0, limit: 999999, resetsAt, exempt: true };
  }

  const limits = await getEffectiveQuotaLimits(userId);
  const limit = limitOverride ?? limits[kind];
  const dateStr = getUtcDateString();
  const key = redisKey("quota", dateStr, userId, kind);

  const existsRes = await withRedis((c) => c.exists(key));
  if (existsRes.ok && existsRes.value === 0) {
    await seedRedisCounterFromPostgres(userId, kind, dateStr);
  }

  const res = await withRedis(async (client) => {
    const raw = (await client.eval(
      RESERVE_LUA,
      1,
      key,
      String(limit),
      "172800"
    )) as [number, number];
    return {
      allowed: Number(raw[0]) === 1,
      used: Number(raw[1]),
    };
  });

  if (res.ok) {
    return {
      allowed: res.value.allowed,
      used: res.value.used,
      limit,
      resetsAt,
    };
  }

  // Redis down fallback: 50% cap in-memory
  const fallbackLimit = Math.max(1, Math.floor(limit * 0.5));
  const memKey = `${dateStr}:${userId}:${kind}`;
  const cur = memoryCounters.get(memKey) ?? 0;
  if (cur >= fallbackLimit) {
    return { allowed: false, used: cur, limit: fallbackLimit, resetsAt };
  }
  const next = cur + 1;
  memoryCounters.set(memKey, next);
  return { allowed: true, used: next, limit: fallbackLimit, resetsAt };
}

export async function releaseQuota(
  userId: string,
  kind: QuotaKind
): Promise<void> {
  const dateStr = getUtcDateString();
  const key = redisKey("quota", dateStr, userId, kind);

  const res = await withRedis((c) => c.eval(RELEASE_LUA, 1, key));
  if (!res.ok) {
    const memKey = `${dateStr}:${userId}:${kind}`;
    const cur = memoryCounters.get(memKey) ?? 0;
    if (cur > 0) memoryCounters.set(memKey, cur - 1);
  }
}

export async function getUserUsageSummary(
  userId: string,
  role: UserRole = "user"
): Promise<UserUsageSummary> {
  const dateStr = getUtcDateString();
  const resetsAt = getNextUtcMidnightIso();
  const exempt = isStaffRole(role);
  const limits = await getEffectiveQuotaLimits(userId);

  const kinds: QuotaKind[] = ["messages", "regenerations", "drafts"];
  const counts: Record<QuotaKind, number> = {
    messages: 0,
    regenerations: 0,
    drafts: 0,
  };

  const redisRes = await withRedis(async (c) => {
    const keys = kinds.map((k) => redisKey("quota", dateStr, userId, k));
    return c.mget(...keys);
  });

  if (redisRes.ok) {
    let anyMissing = false;
    kinds.forEach((k, idx) => {
      const val = redisRes.value[idx];
      if (val === null || val === undefined) anyMissing = true;
      else counts[k] = Number(val) || 0;
    });

    if (anyMissing) {
      for (const k of kinds) {
        if (redisRes.value[kinds.indexOf(k)] === null) {
          counts[k] = await seedRedisCounterFromPostgres(userId, k, dateStr);
        }
      }
    }
  } else {
    for (const k of kinds) {
      counts[k] = memoryCounters.get(`${dateStr}:${userId}:${k}`) ?? 0;
    }
  }

  return {
    date: dateStr,
    resetsAt,
    exempt,
    messages: { used: counts.messages, limit: limits.messages },
    regenerations: { used: counts.regenerations, limit: limits.regenerations },
    drafts: { used: counts.drafts, limit: limits.drafts },
  };
}

export async function flushUserQuotaToPostgres(
  userId: string,
  dateStr: string = getUtcDateString()
): Promise<void> {
  const kinds: QuotaKind[] = ["messages", "regenerations", "drafts"];
  const res = await withRedis(async (c) => {
    const keys = kinds.map((k) => redisKey("quota", dateStr, userId, k));
    return c.mget(...keys);
  });
  if (!res.ok) return;

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("daily_usage")
    .select("messages, regenerations, drafts")
    .eq("user_id", userId)
    .eq("usage_date", dateStr)
    .maybeSingle();

  const nextMessages = Math.max(
    Number(existing?.messages ?? 0),
    Number(res.value[0] ?? 0)
  );
  const nextRegens = Math.max(
    Number(existing?.regenerations ?? 0),
    Number(res.value[1] ?? 0)
  );
  const nextDrafts = Math.max(
    Number(existing?.drafts ?? 0),
    Number(res.value[2] ?? 0)
  );

  await admin.from("daily_usage").upsert(
    {
      user_id: userId,
      usage_date: dateStr,
      messages: nextMessages,
      regenerations: nextRegens,
      drafts: nextDrafts,
    },
    { onConflict: "user_id,usage_date" }
  );
}
