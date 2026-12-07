import type { SupabaseClient } from "@supabase/supabase-js";
import { completeChat } from "@/lib/llm/client";
import {
  estimateTokens,
  type PromptMessageRecord,
} from "@/lib/llm/promptBuilder";

export const SUMMARY_INSTRUCTION =
  "Summarize the story so far in under 200 words: key events, relationship status, names, promises, and location. Third person, past tense.";

export function getUnsummarizedMessages(
  messages: PromptMessageRecord[],
  summaryThroughMessageId: string | null
): PromptMessageRecord[] {
  const selected = messages.filter((m) => m.is_selected !== false);
  if (!summaryThroughMessageId) return selected;

  const idx = selected.findIndex((m) => m.id === summaryThroughMessageId);
  if (idx === -1) return selected;
  return selected.slice(idx + 1);
}

export function shouldTriggerSummary(
  unsummarizedMessages: PromptMessageRecord[],
  historyBudget: number
): boolean {
  if (historyBudget <= 0 || unsummarizedMessages.length < 4) return false;
  const totalTokens = unsummarizedMessages.reduce(
    (sum, m) => sum + estimateTokens(m.content),
    0
  );
  return totalTokens > historyBudget * 0.6;
}

export async function generateRollingSummary(params: {
  existingSummary: string;
  unsummarizedMessages: PromptMessageRecord[];
  completeFn?: typeof completeChat;
}): Promise<{ summary: string; throughMessageId: string } | null> {
  const { existingSummary, unsummarizedMessages, completeFn = completeChat } =
    params;
  if (unsummarizedMessages.length < 2) return null;

  // Summarize the oldest half of unsummarized messages so recent turns remain verbatim
  const sliceCount = Math.max(
    1,
    Math.floor(unsummarizedMessages.length / 2)
  );
  const toSummarize = unsummarizedMessages.slice(0, sliceCount);
  const lastSummarized = toSummarize[toSummarize.length - 1];
  if (!lastSummarized) return null;

  const transcript = toSummarize
    .map((m) => `${m.role === "user" ? "User" : "Character"}: ${m.content}`)
    .join("\n");

  const userContent = existingSummary
    ? `Existing summary:\n${existingSummary}\n\nNew events:\n${transcript}`
    : `Events:\n${transcript}`;

  const summary = await completeFn({
    messages: [
      { role: "system", content: SUMMARY_INSTRUCTION },
      { role: "user", content: userContent },
    ],
    temperature: 0.3,
    maxTokens: 250,
  });

  if (!summary) return null;

  return {
    summary,
    throughMessageId: lastSummarized.id,
  };
}

export async function runRollingSummaryIfNeeded(params: {
  supabase: SupabaseClient;
  conversationId: string;
  existingSummary: string;
  summaryThroughMessageId: string | null;
  messages: PromptMessageRecord[];
  historyBudget: number;
}): Promise<void> {
  try {
    const unsummarized = getUnsummarizedMessages(
      params.messages,
      params.summaryThroughMessageId
    );
    if (!shouldTriggerSummary(unsummarized, params.historyBudget)) {
      return;
    }

    const result = await generateRollingSummary({
      existingSummary: params.existingSummary,
      unsummarizedMessages: unsummarized,
    });
    if (!result) return;

    await params.supabase
      .from("conversations")
      .update({
        summary: result.summary,
        summary_through_message_id: result.throughMessageId,
      })
      .eq("id", params.conversationId);
  } catch {
    // Ignore failures so summary never blocks chat and retries on the next turn
  }
}
