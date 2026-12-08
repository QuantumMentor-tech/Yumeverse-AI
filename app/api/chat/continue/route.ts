import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/error";
import { chatRateLimiter } from "@/lib/rate-limit";
import { continueSchema } from "@/lib/validators/chat";
import {
  buildPrompt,
  estimateTokens,
  type PromptCharacter,
  type PromptMessageRecord,
} from "@/lib/llm/promptBuilder";
import { createSseResponse, streamWithOutputSafety } from "@/lib/chat/sse";
import { getContentPolicy, isStaffRole } from "@/lib/safety/policy";
import { getServiceMode } from "@/lib/usage/budget";
import { reserveQuota } from "@/lib/usage/quota";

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

  if (serviceMode !== "normal" && !isStaffRole(policy.role)) {
    return apiError(
      503,
      "FEATURE_LIMITED",
      "Continue is temporarily paused while the service is busy."
    );
  }

  const quota = await reserveQuota(user.id, "regenerations", policy.role);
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

  const parsed = continueSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid continue request."
    );
  }

  const { conversationId } = parsed.data;

  const { data: conversation } = await supabase
    .from("conversations")
    .select("id, user_id, character_id, summary, scenario_override")
    .eq("id", conversationId)
    .maybeSingle();

  if (!conversation || conversation.user_id !== user.id) {
    return apiError(404, "NOT_FOUND", "Conversation not found.");
  }

  const [{ data: character }, { data: profile }, { data: historyRows }] =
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
        .select("id, role, content, turn_id, is_selected, created_at")
        .eq("conversation_id", conversationId)
        .eq("is_selected", true)
        .order("created_at", { ascending: true }),
    ]);

  if (!character) {
    return apiError(404, "NOT_FOUND", "Character not found.");
  }

  const history = (historyRows ?? []) as (PromptMessageRecord & {
    turn_id: string;
  })[];
  const lastMessage = history[history.length - 1];

  if (!lastMessage || lastMessage.role !== "assistant") {
    return apiError(
      400,
      "NO_ASSISTANT_MESSAGE",
      "There is no assistant reply to continue."
    );
  }

  const { messages } = buildPrompt({
    character: character as PromptCharacter,
    userProfile: { display_name: profile?.display_name ?? null },
    conversation: {
      summary: conversation.summary ?? "",
      scenario_override: conversation.scenario_override ?? null,
    },
    recentMessages: history,
    adultMode: Boolean(profile?.adult_mode),
  });

  messages.push({
    role: "system",
    content:
      "Continue seamlessly from the end of your previous reply without repeating what you already wrote. Keep the same voice and formatting.",
  });

  return createSseResponse(async (send, signal) => {
    send({ type: "start", turnId: lastMessage.turn_id });

    const result = await streamWithOutputSafety({
      messages,
      signal,
      onToken: (delta) => send({ type: "token", text: delta }),
    });

    if (result.aborted) {
      return;
    }

    const continuation = result.text.trim();
    if (!continuation) {
      send({
        type: "error",
        code: "EMPTY_RESPONSE",
        message: "Unable to continue reply. Please try again.",
      });
      return;
    }

    const combined = result.safetyTripped
      ? continuation
      : `${lastMessage.content.trimEnd()}\n\n${continuation}`;

    const { error: updateError } = await supabase
      .from("messages")
      .update({
        content: combined,
        token_estimate: estimateTokens(combined),
      })
      .eq("id", lastMessage.id);

    if (updateError) {
      send({
        type: "error",
        code: "DB_ERROR",
        message: "Failed to save continued reply.",
      });
      return;
    }

    send({ type: "done", messageId: lastMessage.id });
  }, request.signal);
}
