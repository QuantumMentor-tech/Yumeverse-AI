import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/error";
import { chatRateLimiter } from "@/lib/rate-limit";
import { regenerateSchema } from "@/lib/validators/chat";
import {
  buildPrompt,
  estimateTokens,
  type PromptCharacter,
  type PromptMessageRecord,
} from "@/lib/llm/promptBuilder";
import { createSseResponse, streamWithOutputSafety } from "@/lib/chat/sse";
import { getContentPolicy, isStaffRole } from "@/lib/safety/policy";
import { getServiceMode } from "@/lib/usage/budget";
import { getDefaultQuotaLimits, releaseQuota, reserveQuota } from "@/lib/usage/quota";

const MAX_VARIANTS_PER_TURN = 8;

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return apiError(401, "UNAUTHORIZED", "Please log in to continue.");
  }

  const [policy, serviceMode] = await Promise.all([
    getContentPolicy(user.id),
    getServiceMode(),
  ]);

  if (serviceMode === "at_capacity" && !isStaffRole(policy.role)) {
    return apiError(
      503,
      "AT_CAPACITY",
      "We've reached today's free capacity. Chats reset at 00:00 UTC."
    );
  }

  const regenLimit =
    serviceMode === "conserve"
      ? Math.max(1, Math.floor(getDefaultQuotaLimits().regenerations * 0.5))
      : undefined;

  const quota = await reserveQuota(
    user.id,
    "regenerations",
    policy.role,
    regenLimit
  );
  if (!quota.allowed) {
    return apiError(429, "QUOTA_EXCEEDED", "Daily regeneration limit reached.");
  }

  const rate = await chatRateLimiter.check(user.id);
  if (!rate.allowed) {
    return apiError(
      429,
      "RATE_LIMITED",
      `Too many messages. Please wait ${rate.retryAfterSeconds}s before trying again.`,
      { "Retry-After": String(rate.retryAfterSeconds) }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "INVALID_JSON", "Invalid request body.");
  }

  const parsed = regenerateSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid regenerate request."
    );
  }

  const { conversationId, turnId } = parsed.data;

  const { data: conversation } = await supabase
    .from("conversations")
    .select("id, user_id, character_id, summary, scenario_override")
    .eq("id", conversationId)
    .maybeSingle();

  if (!conversation || conversation.user_id !== user.id) {
    await releaseQuota(user.id, "regenerations");
    return apiError(404, "NOT_FOUND", "Conversation not found.");
  }

  const { data: turnVariants } = await supabase
    .from("messages")
    .select("id, created_at")
    .eq("conversation_id", conversationId)
    .eq("turn_id", turnId)
    .eq("role", "assistant")
    .order("created_at", { ascending: true });

  if (!turnVariants || turnVariants.length === 0) {
    return apiError(404, "NOT_FOUND", "Assistant turn not found.");
  }

  if (turnVariants.length >= MAX_VARIANTS_PER_TURN) {
    return apiError(
      400,
      "VARIANT_LIMIT",
      "Maximum of 8 variants per turn reached."
    );
  }

  const firstVariantTime = turnVariants[0]!.created_at;

  const [{ data: character }, { data: profile }, { data: priorRows }] =
    await Promise.all([
      supabase
        .from("characters")
        .select(
          "name, age, personality, backstory, speaking_style, scenario, genres, example_dialogues"
        )
        .eq("id", conversation.character_id)
        .single(),
      supabase
        .from("profiles")
        .select("display_name, adult_mode")
        .eq("id", user.id)
        .single(),
      supabase
        .from("messages")
        .select("id, role, content, is_selected, created_at")
        .eq("conversation_id", conversationId)
        .eq("is_selected", true)
        .lt("created_at", firstVariantTime)
        .order("created_at", { ascending: true }),
    ]);

  if (!character) {
    return apiError(404, "NOT_FOUND", "Character not found.");
  }

  const { messages } = buildPrompt({
    character: character as PromptCharacter,
    userProfile: { display_name: profile?.display_name ?? null },
    conversation: {
      summary: conversation.summary ?? "",
      scenario_override: conversation.scenario_override ?? null,
    },
    recentMessages: (priorRows ?? []) as PromptMessageRecord[],
    adultMode: Boolean(profile?.adult_mode),
  });

  return createSseResponse(async (send, signal) => {
    send({ type: "start", turnId });

    const result = await streamWithOutputSafety({
      messages,
      signal,
      onToken: (delta) => send({ type: "token", text: delta }),
    });

    if (result.aborted) {
      return;
    }

    const finalContent = result.text.trim();
    if (!finalContent) {
      send({
        type: "error",
        code: "EMPTY_RESPONSE",
        message: "The character didn't reply. Please retry.",
      });
      return;
    }

    await supabase
      .from("messages")
      .update({ is_selected: false })
      .eq("conversation_id", conversationId)
      .eq("turn_id", turnId);

    const { data: savedVariant, error: saveError } = await supabase
      .from("messages")
      .insert({
        conversation_id: conversationId,
        role: "assistant",
        content: finalContent,
        turn_id: turnId,
        is_selected: true,
        token_estimate: estimateTokens(finalContent),
      })
      .select("id")
      .single();

    if (saveError || !savedVariant) {
      send({
        type: "error",
        code: "DB_ERROR",
        message: "Failed to save regenerated reply.",
      });
      return;
    }

    send({ type: "done", messageId: savedVariant.id });
  }, request.signal);
}
