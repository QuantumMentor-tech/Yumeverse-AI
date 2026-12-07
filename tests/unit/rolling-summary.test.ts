import { describe, expect, it, vi } from "vitest";
import {
  generateRollingSummary,
  getUnsummarizedMessages,
  runRollingSummaryIfNeeded,
  shouldTriggerSummary,
} from "@/lib/llm/summary";
import type { PromptMessageRecord } from "@/lib/llm/promptBuilder";

describe("rolling summary", () => {
  const sampleMessages: PromptMessageRecord[] = [
    { id: "m1", role: "assistant", content: "Welcome to New Kyoto." },
    { id: "m2", role: "user", content: "I brought the drive." },
    { id: "m3", role: "assistant", content: "Good, follow me into the alley." },
    { id: "m4", role: "user", content: "Watch out for the drones overhead!" },
  ];

  it("triggers when unsummarized tokens exceed 60% of historyBudget", () => {
    expect(shouldTriggerSummary(sampleMessages, 5000)).toBe(false);
    expect(shouldTriggerSummary(sampleMessages, 50)).toBe(true);
  });

  it("slices unsummarized messages after summaryThroughMessageId", () => {
    const unsummarized = getUnsummarizedMessages(sampleMessages, "m2");
    expect(unsummarized.map((m) => m.id)).toEqual(["m3", "m4"]);
  });

  it("returns summary and correct boundary message id", async () => {
    const mockComplete = vi
      .fn()
      .mockResolvedValue("They met in New Kyoto with the encrypted drive.");

    const result = await generateRollingSummary({
      existingSummary: "",
      unsummarizedMessages: sampleMessages,
      completeFn: mockComplete,
    });

    expect(result).toEqual({
      summary: "They met in New Kyoto with the encrypted drive.",
      throughMessageId: "m2",
    });
    expect(mockComplete).toHaveBeenCalledWith(
      expect.objectContaining({
        temperature: 0.3,
        maxTokens: 250,
      })
    );
  });

  it("tolerates LLM failures without throwing", async () => {
    await expect(
      runRollingSummaryIfNeeded({
        supabase: {} as never,
        conversationId: "conv-1",
        existingSummary: "",
        summaryThroughMessageId: null,
        messages: sampleMessages,
        historyBudget: 50,
      })
    ).resolves.toBeUndefined();
  });
});
