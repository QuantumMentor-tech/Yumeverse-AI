import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { redisKey, withRedis } from "@/lib/redis/client";
import { hashIpAddress } from "@/lib/safety/policy";

const memoryStreamCounts = new Map<string, number>();

export async function acquireStreamSlot(
  userId: string
): Promise<{ allowed: boolean; current: number; max: number }> {
  const max = Math.max(
    1,
    Number(process.env.MAX_CONCURRENT_STREAMS_PER_USER ?? "2") || 2
  );
  const key = redisKey("streams", userId);

  const res = await withRedis(async (c) => {
    const cur = await c.incr(key);
    await c.expire(key, 150); // Safety TTL so crashed streams self-heal
    if (cur > max) {
      await c.decr(key);
      return { allowed: false, current: cur - 1, max };
    }
    return { allowed: true, current: cur, max };
  });

  if (res.ok) return res.value;

  const fallbackMax = Math.max(1, Math.floor(max * 0.5));
  const cur = memoryStreamCounts.get(userId) ?? 0;
  if (cur >= fallbackMax) {
    return { allowed: false, current: cur, max: fallbackMax };
  }
  memoryStreamCounts.set(userId, cur + 1);
  return { allowed: true, current: cur + 1, max: fallbackMax };
}

export async function releaseStreamSlot(userId: string): Promise<void> {
  const key = redisKey("streams", userId);
  const res = await withRedis(async (c) => {
    const cur = await c.decr(key);
    if (cur <= 0) await c.del(key);
  });

  if (!res.ok) {
    const cur = memoryStreamCounts.get(userId) ?? 0;
    if (cur <= 1) memoryStreamCounts.delete(userId);
    else memoryStreamCounts.set(userId, cur - 1);
  }
}

export async function checkDuplicateAndSpeedThrottle(
  userId: string,
  content: string
): Promise<{ allowed: boolean; reason?: string; retryAfterSeconds?: number }> {
  // 1. Speed throttle: >20 messages/minute -> 60s cooldown
  const speedKey = redisKey("speed", userId);
  const cooldownKey = redisKey("cooldown", userId);

  const cdRes = await withRedis((c) => c.ttl(cooldownKey));
  if (cdRes.ok && cdRes.value > 0) {
    return {
      allowed: false,
      reason: "You are sending messages too quickly. Please slow down.",
      retryAfterSeconds: cdRes.value,
    };
  }

  const speedRes = await withRedis(async (c) => {
    const count = await c.incr(speedKey);
    if (count === 1) await c.expire(speedKey, 60);
    if (count > 20) {
      await c.set(cooldownKey, "1", "EX", 60);
      return false;
    }
    return true;
  });

  if (speedRes.ok && !speedRes.value) {
    return {
      allowed: false,
      reason: "You are sending messages too quickly. Please wait 60s.",
      retryAfterSeconds: 60,
    };
  }

  // 2. Duplicate identical message (>5 times in 60s) — hash only, never store message text
  const digest = crypto
    .createHash("sha256")
    .update(content.trim().toLowerCase())
    .digest("hex")
    .slice(0, 16);
  const dupKey = redisKey("dup", userId, digest);

  const dupRes = await withRedis(async (c) => {
    const count = await c.incr(dupKey);
    if (count === 1) await c.expire(dupKey, 60);
    return count <= 5;
  });

  if (dupRes.ok && !dupRes.value) {
    return {
      allowed: false,
      reason: "Duplicate message sent too many times. Please vary your message.",
      retryAfterSeconds: 60,
    };
  }

  return { allowed: true };
}

export function getHashedClientIp(request: Request): string {
  const headerName = (
    process.env.TRUSTED_PROXY_HEADER || "x-forwarded-for"
  ).toLowerCase();
  const raw = request.headers.get(headerName);
  const ip = raw?.split(",")[0]?.trim() || "unknown";
  return hashIpAddress(ip) ?? "unknown";
}

export function isJsonBodyWithinLimit(
  request: Request,
  maxBytes: number = 100 * 1024
): boolean {
  const lenHeader = request.headers.get("content-length");
  if (!lenHeader) return true;
  const len = Number(lenHeader);
  return !Number.isFinite(len) || len <= maxBytes;
}

export async function cleanupStaleMemoryJobs(
  supabaseAdmin: SupabaseClient
): Promise<number> {
  const tenMinutesAgo = new Date(Date.now() - 10 * 60_000).toISOString();
  const { data: stale } = await supabaseAdmin
    .from("memory_jobs")
    .select("id, attempts")
    .eq("status", "processing")
    .lt("created_at", tenMinutesAgo);

  let cleaned = 0;
  for (const job of stale ?? []) {
    const nextStatus = job.attempts >= 3 ? "failed" : "pending";
    await supabaseAdmin
      .from("memory_jobs")
      .update({
        status: nextStatus,
        finished_at: nextStatus === "failed" ? new Date().toISOString() : null,
      })
      .eq("id", job.id);
    cleaned += 1;
  }
  return cleaned;
}
