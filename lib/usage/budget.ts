import { createAdminClient } from "@/lib/supabase/server";
import { logger } from "@/lib/log";
import { redisKey, withRedis } from "@/lib/redis/client";
import { getTodayCostUsd } from "@/lib/usage/cost";

export type ServiceMode = "normal" | "conserve" | "at_capacity";

let lastKnownMode: ServiceMode = "normal";

async function sendAlertWebhook(event: string, data: Record<string, unknown>) {
  const url = process.env.ALERT_WEBHOOK_URL;
  if (!url) return;
  void fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event, ts: new Date().toISOString(), ...data }),
  }).catch(() => null);
}

export function computeModeFromCost(
  todayCost: number,
  dailyBudget: number,
  softThreshold: number,
  hardThreshold: number
): ServiceMode {
  if (dailyBudget <= 0) return "normal";
  const ratio = todayCost / dailyBudget;
  if (ratio >= hardThreshold) return "at_capacity";
  if (ratio >= softThreshold) return "conserve";
  return "normal";
}

export async function getServiceMode(): Promise<ServiceMode> {
  // 1. Check forced mode in Redis or system_settings
  const forcedKey = redisKey("budget", "forced_mode");
  const redisForced = await withRedis((c) => c.get(forcedKey));
  if (
    redisForced.ok &&
    redisForced.value &&
    ["normal", "conserve", "at_capacity"].includes(redisForced.value)
  ) {
    return redisForced.value as ServiceMode;
  }

  try {
    const admin = createAdminClient();
    const { data: setting } = await admin
      .from("system_settings")
      .select("value")
      .eq("key", "forced_service_mode")
      .maybeSingle();

    const val = setting?.value as
      | { mode?: ServiceMode; expiresAt?: string }
      | undefined;
    if (
      val?.mode &&
      val.expiresAt &&
      new Date(val.expiresAt).getTime() > Date.now()
    ) {
      return val.mode;
    }
  } catch {
    // Fallback to cost calculation
  }

  const dailyBudget = Number(process.env.DAILY_BUDGET_USD ?? "5") || 5;
  const soft = Number(process.env.BUDGET_SOFT_THRESHOLD ?? "0.8") || 0.8;
  const hard = Number(process.env.BUDGET_HARD_THRESHOLD ?? "1.0") || 1.0;

  const todayCost = await getTodayCostUsd();
  const mode = computeModeFromCost(todayCost, dailyBudget, soft, hard);

  if (mode !== lastKnownMode) {
    logger.warn("service_mode_changed", { from: lastKnownMode, to: mode });
    void sendAlertWebhook("service_mode_changed", {
      from: lastKnownMode,
      to: mode,
    });
    lastKnownMode = mode;
  }

  return mode;
}

export async function forceServiceMode(
  mode: ServiceMode,
  durationMinutes: number,
  adminId: string
): Promise<void> {
  const expiresAt = new Date(
    Date.now() + durationMinutes * 60_000
  ).toISOString();
  const forcedKey = redisKey("budget", "forced_mode");

  await withRedis((c) =>
    c.set(forcedKey, mode, "EX", Math.max(60, durationMinutes * 60))
  );

  const admin = createAdminClient();
  await admin.from("system_settings").upsert(
    {
      key: "forced_service_mode",
      value: { mode, expiresAt },
      updated_by: adminId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" }
  );

  await admin.from("audit_log").insert({
    actor_id: adminId,
    action: "force_service_mode",
    target_type: "system_settings",
    target_id: "forced_service_mode",
    metadata: { mode, durationMinutes },
  });
}

// Circuit breaker for LLM provider: 5 consecutive failures in 60s -> open for 30s -> half-open probe
export type BreakerState = "closed" | "open" | "half_open";

export class LlmCircuitBreaker {
  private state: BreakerState = "closed";
  private failureTimestamps: number[] = [];
  private openedAt = 0;
  private halfOpenProbeInFlight = false;

  private readonly failureThreshold: number;
  private readonly windowMs: number;
  private readonly openDurationMs: number;

  constructor(
    failureThreshold: number = 5,
    windowMs: number = 60_000,
    openDurationMs: number = 30_000
  ) {
    this.failureThreshold = failureThreshold;
    this.windowMs = windowMs;
    this.openDurationMs = openDurationMs;
  }

  getState(now: number = Date.now()): BreakerState {
    if (
      this.state === "open" &&
      now - this.openedAt >= this.openDurationMs
    ) {
      this.state = "half_open";
      this.halfOpenProbeInFlight = false;
    }
    return this.state;
  }

  canExecute(now: number = Date.now()): boolean {
    const s = this.getState(now);
    if (s === "closed") return true;
    if (s === "open") return false;
    if (!this.halfOpenProbeInFlight) {
      this.halfOpenProbeInFlight = true;
      return true;
    }
    return false;
  }

  recordSuccess(): void {
    this.state = "closed";
    this.failureTimestamps = [];
    this.halfOpenProbeInFlight = false;
  }

  recordFailure(now: number = Date.now()): void {
    if (this.state === "half_open") {
      this.state = "open";
      this.openedAt = now;
      this.halfOpenProbeInFlight = false;
      return;
    }

    const cutoff = now - this.windowMs;
    this.failureTimestamps = this.failureTimestamps.filter((t) => t > cutoff);
    this.failureTimestamps.push(now);

    if (this.failureTimestamps.length >= this.failureThreshold) {
      this.state = "open";
      this.openedAt = now;
      logger.error("llm_circuit_breaker_opened");
      void sendAlertWebhook("llm_circuit_breaker_opened", {});
    }
  }

  reset(): void {
    this.state = "closed";
    this.failureTimestamps = [];
    this.openedAt = 0;
    this.halfOpenProbeInFlight = false;
  }
}

export const llmCircuitBreaker = new LlmCircuitBreaker(5, 60_000, 30_000);
