import { createAdminClient, createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/error";
import { chatRateLimiter } from "@/lib/rate-limit";
import { chatMessageSchema } from "@/lib/validators/chat";
import { getContentPolicy } from "@/lib/safety/policy";
import { checkInputWithClassifier } from "@/lib/safety/checkInput";
import { getCrisisResponse } from "@/lib/safety/crisis";
import { completeChat } from "@/lib/llm/client";
import {
  buildCharacterReminder,
  getLengthGuardKind,
  insertReminderBeforeLastUser,
  isRepetitiveReply,
  shouldInsertReminder,
  trimSpeakingForUser,
} from "@/lib/llm/consistency";
import {
  buildPrompt,
  estimateTokens,
  type PromptCharacter,
  type PromptMessageRecord,
} from "@/lib/llm/promptBuilder";
import { runRollingSummaryIfNeeded } from "@/lib/llm/summary";
import { retrieveMemories } from "@/lib/memory/retrieve";
import {
  incrementAndMaybeEnqueueMemoryJob,
  triggerMemoryWorkerAsync,
} from "@/lib/memory/jobs";
import { createSseResponse, streamWithOutputSafety } from "@/lib/chat/sse";
import { getServiceMode } from "@/lib/usage/budget";
import { recordUsageEvent } from "@/lib/usage/cost";
import { releaseQuota, reserveQuota } from "@/lib/usage/quota";
import {
  acquireStreamSlot,
  checkDuplicateAndSpeedThrottle,
  isJsonBodyWithinLimit,
  releaseStreamSlot,
} from "@/lib/usage/abuse";
import { isStaffRole } from "@/lib/safety/policy";
import { getLlmConfig } from "@/lib/llm/types";
import { getKillSwitches } from "@/lib/ops/kill-switches";
import {
  decrementActiveStreams,
  incrementActiveStreams,
} from "@/lib/ops/shutdown";

export async function POST(request: Request) {
  const switches = await getKillSwitches();
  if (switches.chat_disabled) {
    return apiError(
      503,
      "CHAT_DISABLED",
      "Chat is temporarily paused for maintenance. Please try again shortly."
    );
  }
  incrementActiveStreams();
  try {
    return await handleChatPost(request);
  } finally {
    decrementActiveStreams();
  }
}

async function handleChatPost(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return apiError(401, "UNAUTHORIZED", "Please log in to continue.");
  }

  const policy = await getContentPolicy(user.id);
  if (policy.status !== "active") {
    return apiError(
      403,
      "ACCOUNT_RESTRICTED",
      "Your account is currently restricted."
    );
  }

  if (!isJsonBodyWithinLimit(request)) {
    return apiError(413, "PAYLOAD_TOO_LARGE", "Request body exceeds 100 KB.");
  }

  const serviceMode = await getServiceMode();
  if (serviceMode === "at_capacity" && !isStaffRole(policy.role)) {
    return apiError(
      503,
      "AT_CAPACITY",
      "We've reached today's free capacity. Chats reset at 00:00 UTC."
    );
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

  const parsed = chatMessageSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid chat request."
    );
  }

  const { conversationId, content } = parsed.data;
  const maxChars = Math.max(
    100,
    Number(process.env.MAX_USER_MESSAGE_CHARS ?? "4000") || 4000
  );
  if (content.length > maxChars) {
    return apiError(
      400,
      "MESSAGE_TOO_LONG",
      `Message must be ${maxChars} characters or fewer.`
    );
  }

  const throttle = await checkDuplicateAndSpeedThrottle(user.id, content);
  if (!throttle.allowed && !isStaffRole(policy.role)) {
    return apiError(
      429,
      "ABUSE_THROTTLED",
      throttle.reason ?? "Too many requests. Please slow down.",
      { "Retry-After": String(throttle.retryAfterSeconds ?? 60) }
    );
  }

  const quota = await reserveQuota(user.id, "messages", policy.role);
  if (!quota.allowed) {
    return apiError(
      429,
      "QUOTA_EXCEEDED",
      "Daily message limit reached.",
      undefined
    );
  }

  const streamSlot = await acquireStreamSlot(user.id);
  if (!streamSlot.allowed) {
    await releaseQuota(user.id, "messages");
    return apiError(
      429,
      "TOO_MANY_STREAMS",
      "Too many active responses at once. Wait for one to finish."
    );
  }

  const { data: conversation } = await supabase
    .from("conversations")
    .select(
      "id, user_id, character_id, summary, summary_through_message_id, scenario_override"
    )
    .eq("id", conversationId)
    .maybeSingle();

  if (!conversation || conversation.user_id !== user.id) {
    await Promise.all([
      releaseQuota(user.id, "messages"),
      releaseStreamSlot(user.id),
    ]);
    return apiError(404, "NOT_FOUND", "Conversation not found.");
  }

  const safety = await checkInputWithClassifier(content);

  if (
    safety.category === "MINOR_SEXUAL" ||
    safety.category === "REAL_PERSON_SEXUAL"
  ) {
    await Promise.all([
      releaseQuota(user.id, "messages"),
      releaseStreamSlot(user.id),
    ]);
    try {
      const admin = createAdminClient();
      await admin.from("safety_events").insert({
        user_id: user.id,
        category: safety.category,
      });
    } catch {
      // Never block safety enforcement if logging fails
    }

    return apiError(
      422,
      "SAFETY_BLOCKED",
      "That request isn't allowed on Yumeverse."
    );
  }

  const userTurnId = crypto.randomUUID();
  const { error: userMsgError } = await supabase.from("messages").insert({
    conversation_id: conversationId,
    role: "user",
    content,
    turn_id: userTurnId,
    is_selected: true,
    token_estimate: estimateTokens(content),
  });

  if (userMsgError) {
    return apiError(500, "DB_ERROR", "Failed to save message.");
  }

  if (safety.category === "SELF_HARM") {
    try {
      const admin = createAdminClient();
      await admin.from("safety_events").insert({
        user_id: user.id,
        category: safety.category,
      });
    } catch {
      // Non-fatal
    }

    const crisis = getCrisisResponse();
    return createSseResponse(async (send) => {
      send({
        type: "safety",
        category: "SELF_HARM",
        message: crisis.message,
        resources: crisis.resources,
      });
      send({ type: "done", messageId: userTurnId });
    }, request.signal);
  }

  const [{ data: character }, { data: profile }, { data: historyRows }] =
    await Promise.all([
      supabase
        .from("characters")
        .select(
          "name, age, personality, backstory, speaking_style, scenario, genres, example_dialogues, content_rating, moderation_status, deleted_at"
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
        .order("created_at", { ascending: true }),
    ]);

  if (!character || character.deleted_at || character.moderation_status !== "visible") {
    return apiError(
      403,
      "CHARACTER_UNAVAILABLE",
      "This character is unavailable."
    );
  }

  if (character.content_rating === "mature" && !policy.canViewMature) {
    return apiError(
      403,
      "MATURE_LOCKED",
      "Turn on mature mode in Settings to continue."
    );
  }

  const promptMessages = (historyRows ?? []) as PromptMessageRecord[];
  const lastAssistant = [...promptMessages]
    .reverse()
    .find((m) => m.role === "assistant");
  const queryText = [lastAssistant?.content ?? "", content]
    .filter(Boolean)
    .join("\n")
    .slice(0, 600);

  const memoryContext = await retrieveMemories({
    supabase,
    userId: user.id,
    characterId: conversation.character_id,
    queryText,
  }).catch(() => ({
    enabled: false,
    state: undefined,
    memories: [],
  }));

  const { messages: builtMessages, historyBudget } = buildPrompt({
    character: character as PromptCharacter,
    userProfile: { display_name: profile?.display_name ?? null },
    conversation: {
      summary: conversation.summary ?? "",
      scenario_override: conversation.scenario_override ?? null,
    },
    recentMessages: promptMessages,
    adultMode: policy.canViewMature,
    relationshipState: memoryContext.state,
    memories: memoryContext.memories.map((m) => ({
      id: m.id,
      content: m.content,
    })),
  });

  const assistantReplies = promptMessages
    .filter((m) => m.role === "assistant")
    .map((m) => m.content);

  const messages = shouldInsertReminder(assistantReplies.length + 1)
    ? insertReminderBeforeLastUser(
        builtMessages,
        buildCharacterReminder(
          character as PromptCharacter,
          conversation.scenario_override ?? null
        )
      )
    : builtMessages;

  const retrievedMemoryIds = memoryContext.memories.map((m) => m.id);
  const assistantTurnId = crypto.randomUUID();
  const startedAt = Date.now();
  const llmConfig = getLlmConfig();
  const inputTokensEst = messages.reduce(
    (sum, m) => sum + estimateTokens(m.content),
    0
  );

  return createSseResponse(async (send, signal) => {
    // 120s hard-stop protection for slow/long streams
    const hardStopController = new AbortController();
    const hardStopTimer = setTimeout(() => hardStopController.abort(), 120_000);
    const onParentAbort = () => hardStopController.abort();
    signal.addEventListener("abort", onParentAbort, { once: true });

    let tokenReachedUser = false;
    try {
      send({ type: "start", turnId: assistantTurnId });

      const result = await streamWithOutputSafety({
        messages,
        signal: hardStopController.signal,
        onToken: (delta) => {
          tokenReachedUser = true;
          send({ type: "token", text: delta });
        },
      });

      if (result.aborted) {
        const partial = result.text.trim();
        if (partial.length >= 20) {
          await supabase.from("messages").insert({
            conversation_id: conversationId,
            role: "assistant",
            content: `${partial} [partial]`,
            turn_id: assistantTurnId,
            is_selected: true,
            token_estimate: estimateTokens(partial),
          });
        } else {
          await releaseQuota(user.id, "messages");
        }
        void recordUsageEvent({
          userId: user.id,
          kind: "chat",
          model: llmConfig.model,
          inputTokens: inputTokensEst,
          outputTokens: estimateTokens(partial),
          latencyMs: Date.now() - startedAt,
          status: "aborted",
          estimated: true,
        });
        return;
      }

      let finalContent = result.text.trim();
      if (!finalContent) {
        if (!tokenReachedUser) await releaseQuota(user.id, "messages");
        send({
          type: "error",
          code: "EMPTY_RESPONSE",
          message: "The character didn't reply. Please retry.",
        });
        return;
      }

      if (!result.safetyTripped) {
        // Skip repetition-guard regeneration in conserve mode
        if (
          serviceMode !== "conserve" &&
          isRepetitiveReply(finalContent, assistantReplies)
        ) {
          try {
            const fresh = await completeChat({
              messages: [
                ...messages,
                {
                  role: "system",
                  content:
                    "Write a fresh response. Do not reuse earlier phrasing or openings.",
                },
              ],
              signal: hardStopController.signal,
            });
            if (fresh && fresh.trim().length > 0) {
              finalContent = fresh.trim();
            }
          } catch {
            // Keep original reply if silent regeneration fails
          }
        }

        const trimmedUserVoice = trimSpeakingForUser(
          finalContent,
          profile?.display_name ?? ""
        );
        finalContent = trimmedUserVoice.text;

        const lengthKind = getLengthGuardKind(finalContent);
        if (lengthKind) {
          try {
            const admin = createAdminClient();
            await admin.from("consistency_events").insert({
              user_id: user.id,
              kind: lengthKind,
            });
          } catch {
            // Non-fatal
          }
        }
      }

      if (result.safetyTripped) {
        send({
          type: "safety",
          category: "OUTPUT_FILTERED",
          message: finalContent,
        });
      }

      const { data: savedAssistant, error: saveError } = await supabase
        .from("messages")
        .insert({
          conversation_id: conversationId,
          role: "assistant",
          content: finalContent,
          turn_id: assistantTurnId,
          is_selected: true,
          token_estimate: estimateTokens(finalContent),
          metadata: { memoryIds: retrievedMemoryIds },
        })
        .select("id, role, content, created_at")
        .single();

      if (saveError || !savedAssistant) {
        send({
          type: "error",
          code: "DB_ERROR",
          message: "Failed to save assistant reply.",
        });
        return;
      }

      send({ type: "done", messageId: savedAssistant.id });

      void recordUsageEvent({
        userId: user.id,
        kind: "chat",
        model: llmConfig.model,
        inputTokens: inputTokensEst,
        outputTokens: estimateTokens(finalContent),
        latencyMs: Date.now() - startedAt,
        status: result.safetyTripped ? "blocked" : "ok",
        estimated: true,
      });

      // Pause rolling summary & memory extraction during conserve mode
      if (serviceMode === "normal") {
        void (async () => {
          try {
            const allMsgs: PromptMessageRecord[] = [
              ...promptMessages,
              {
                id: savedAssistant.id,
                role: "assistant",
                content: finalContent,
                is_selected: true,
                created_at: savedAssistant.created_at,
              },
            ];

            await runRollingSummaryIfNeeded({
              supabase,
              conversationId,
              existingSummary: conversation.summary ?? "",
              summaryThroughMessageId:
                conversation.summary_through_message_id ?? null,
              messages: allMsgs,
              historyBudget,
            });

            const admin = createAdminClient();
            const jobRes = await incrementAndMaybeEnqueueMemoryJob({
              supabaseAdmin: admin,
              userId: user.id,
              characterId: conversation.character_id,
              conversationId,
            });
            if (jobRes.enqueued && jobRes.jobId) {
              triggerMemoryWorkerAsync(jobRes.jobId);
            }
          } catch {
            // Memory work never surfaces errors to the user
          }
        })();
      }
    } catch (err) {
      if (!tokenReachedUser) {
        await releaseQuota(user.id, "messages");
      }
      void recordUsageEvent({
        userId: user.id,
        kind: "chat",
        model: llmConfig.model,
        inputTokens: inputTokensEst,
        outputTokens: 0,
        latencyMs: Date.now() - startedAt,
        status: "error",
        errorCode: err instanceof Error ? err.name : "ERROR",
        estimated: true,
      });
      throw err;
    } finally {
      clearTimeout(hardStopTimer);
      signal.removeEventListener("abort", onParentAbort);
      await releaseStreamSlot(user.id);
    }
  }, request.signal);
}
