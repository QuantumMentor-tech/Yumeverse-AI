import { createAdminClient } from "@/lib/supabase/server";
import { redisKey, withRedis } from "@/lib/redis/client";
import { getUtcDateString } from "@/lib/usage/quota";

export type UsageEventKind =
  | "chat"
  | "regenerate"
  | "continue"
  | "draft"
  | "summary"
  | "extraction"
  | "embedding";

export type UsageEventStatus = "ok" | "error" | "aborted" | "blocked";

export function getTokenPrices() {
  return {
    inputPer1M: Number(process.env.LLM_PRICE_INPUT_PER_1M_USD ?? "0.15") || 0,
    outputPer1M: Number(process.env.LLM_PRICE_OUTPUT_PER_1M_USD ?? "0.60") || 0,
    embeddingPer1M:
      Number(process.env.EMBEDDING_PRICE_PER_1M_USD ?? "0.02") || 0,
  };
}

export function computeCostUsd(params: {
  inputTokens: number;
  outputTokens: number;
  embeddingTokens?: number;
}): number {
  const prices = getTokenPrices();
  const inputCost = (params.inputTokens / 1_000_000) * prices.inputPer1M;
  const outputCost = (params.outputTokens / 1_000_000) * prices.outputPer1M;
  const embedCost =
    ((params.embeddingTokens ?? 0) / 1_000_000) * prices.embeddingPer1M;
  return Number((inputCost + outputCost + embedCost).toFixed(6));
}

let cachedTodayCost: { value: number; expiresAt: number } | null = null;

export async function getTodayCostUsd(): Promise<number> {
  if (cachedTodayCost && Date.now() < cachedTodayCost.expiresAt) {
    return cachedTodayCost.value;
  }

  const dateStr = getUtcDateString();
  const globalCostKey = redisKey("cost", "global", dateStr);

  const redisRes = await withRedis((c) => c.get(globalCostKey));
  if (redisRes.ok && redisRes.value !== null) {
    const val = Number(redisRes.value) || 0;
    cachedTodayCost = { value: val, expiresAt: Date.now() + 5000 };
    return val;
  }

  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from("daily_usage")
      .select("cost_usd")
      .eq("usage_date", dateStr);

    const total = (data ?? []).reduce(
      (sum, row) => sum + Number(row.cost_usd ?? 0),
      0
    );
    cachedTodayCost = { value: total, expiresAt: Date.now() + 5000 };
    return total;
  } catch {
    return 0;
  }
}

export async function recordUsageEvent(params: {
  userId: string | null;
  kind: UsageEventKind;
  model: string;
  inputTokens: number;
  outputTokens: number;
  embeddingTokens?: number;
  latencyMs: number;
  status: UsageEventStatus;
  errorCode?: string | null;
  estimated?: boolean;
}): Promise<void> {
  try {
    const costUsd = computeCostUsd({
      inputTokens: params.inputTokens,
      outputTokens: params.outputTokens,
      embeddingTokens: params.embeddingTokens,
    });
    const dateStr = getUtcDateString();

    const admin = createAdminClient();
    await admin.from("usage_events").insert({
      user_id: params.userId,
      kind: params.kind,
      model: params.model,
      input_tokens: params.inputTokens,
      output_tokens: params.outputTokens,
      cost_usd: costUsd,
      latency_ms: Math.max(0, Math.round(params.latencyMs)),
      status: params.status,
      error_code: params.errorCode ?? null,
      metadata: { estimated: Boolean(params.estimated) },
    });

    if (costUsd > 0) {
      const globalKey = redisKey("cost", "global", dateStr);
      await withRedis(async (c) => {
        await c.incrbyfloat(globalKey, costUsd);
        await c.expire(globalKey, 172800);
      });
    }

    if (params.userId) {
      const { data: existing } = await admin
        .from("daily_usage")
        .select("input_tokens, output_tokens, embedding_tokens, cost_usd")
        .eq("user_id", params.userId)
        .eq("usage_date", dateStr)
        .maybeSingle();

      await admin.from("daily_usage").upsert(
        {
          user_id: params.userId,
          usage_date: dateStr,
          input_tokens:
            Number(existing?.input_tokens ?? 0) + params.inputTokens,
          output_tokens:
            Number(existing?.output_tokens ?? 0) + params.outputTokens,
          embedding_tokens:
            Number(existing?.embedding_tokens ?? 0) +
            (params.embeddingTokens ?? 0),
          cost_usd: Number(
            (Number(existing?.cost_usd ?? 0) + costUsd).toFixed(6)
          ),
        },
        { onConflict: "user_id,usage_date" }
      );
    }
  } catch {
    // Async cost recording must never break or delay chat
  }
}
