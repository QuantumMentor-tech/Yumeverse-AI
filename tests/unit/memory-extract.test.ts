import { describe, expect, it } from "vitest";
import {
  enforceOneStepStageChange,
  extractAndStoreMemories,
  parseExtractionJson,
} from "@/lib/memory/extract";
import { processMemoryJob } from "@/lib/memory/jobs";

export function deterministicFakeEmbed(text: string): number[] {
  const vec: number[] = new Array<number>(8).fill(0);
  const lower = text.toLowerCase();
  if (lower.includes("jazz")) vec[0] = 1;
  if (lower.includes("sam")) vec[1] = 1;
  if (lower.includes("coffee")) vec[2] = 1;
  if (lower.includes("cat")) vec[3] = 1;
  if (!vec.some((v) => v !== 0)) vec[7] = 1;
  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0));
  return vec.map((v) => v / norm);
}

describe("memory extraction helpers", () => {
  it("parses JSON with code fences and clamps lengths", () => {
    const raw =
      '```json\n{"memories":[{"content":"' +
      "x".repeat(250) +
      '","type":"preference","importance":9}],"relationship":{"stage":"friend","mood":"warm","note":"Getting along."}}\n```';

    const parsed = parseExtractionJson(raw);
    expect(parsed).not.toBeNull();
    expect(parsed?.memories[0]?.content).toHaveLength(200);
    expect(parsed?.memories[0]?.importance).toBe(5);
    expect(parsed?.relationship?.stage).toBe("friend");
  });

  it("enforces one-step relationship stage transitions except estranged", () => {
    expect(enforceOneStepStageChange("stranger", "partner")).toBe(
      "acquaintance"
    );
    expect(enforceOneStepStageChange("acquaintance", "friend")).toBe("friend");
    expect(enforceOneStepStageChange("friend", "stranger")).toBe(
      "acquaintance"
    );
    expect(enforceOneStepStageChange("friend", "estranged")).toBe("estranged");
  });
});

describe("memory worker failure drills and idempotency", () => {
  it("never throws when LLM returns garbage and marks job cleanly", async () => {
    const updates: unknown[] = [];
    const mockSupabase = {
      from(table: string) {
        if (table === "memory_jobs") {
          return {
            select: () => ({
              eq: () => ({
                order: () => ({
                  limit: async () => ({
                    data: [
                      {
                        id: "job-1",
                        user_id: "u1",
                        conversation_id: "c1",
                        character_id: "ch1",
                        status: "pending",
                        attempts: 0,
                      },
                    ],
                  }),
                }),
              }),
            }),
            update: (payload: unknown) => {
              updates.push(payload);
              return {
                eq: () => ({
                  eq: () => ({
                    select: () => ({
                      maybeSingle: async () => ({ data: { id: "job-1" } }),
                    }),
                  }),
                  then: undefined,
                }),
              };
            },
          };
        }
        if (table === "user_character_state") {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: async () => ({ data: null }),
                }),
              }),
            }),
          };
        }
        if (table === "messages") {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  order: () => ({
                    limit: async () => ({
                      data: [
                        { role: "user", content: "hi" },
                        { role: "assistant", content: "hello" },
                        { role: "user", content: "i am sam" },
                        { role: "assistant", content: "nice to meet you" },
                      ],
                    }),
                  }),
                }),
              }),
            }),
          };
        }
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                order: () => ({
                  order: () => ({
                    limit: async () => ({ data: [] }),
                  }),
                }),
              }),
            }),
          }),
        };
      },
    };

    const res = await processMemoryJob({
      supabaseAdmin: mockSupabase as never,
      completeFn: async () => "totally invalid garbage not json",
      embedBatchFn: async (texts) => texts.map(deterministicFakeEmbed),
    });

    expect(res.processed).toBe(true);
    expect(updates.length).toBeGreaterThan(0);
  });

  it("handles embedding endpoint failure gracefully without crashing extraction", async () => {
    const inserted: unknown[] = [];
    const mockSupabase = {
      from(table: string) {
        if (table === "user_character_state") {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({ maybeSingle: async () => ({ data: null }) }),
              }),
            }),
            upsert: async () => ({ error: null }),
          };
        }
        if (table === "messages") {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  order: () => ({
                    limit: async () => ({
                      data: [
                        { role: "user", content: "1" },
                        { role: "assistant", content: "2" },
                        { role: "user", content: "3" },
                        { role: "assistant", content: "4" },
                      ],
                    }),
                  }),
                }),
              }),
            }),
          };
        }
        if (table === "memories") {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  order: () => ({
                    order: () => ({
                      limit: async () => ({ data: [] }),
                    }),
                    then: undefined,
                  }),
                }),
              }),
            }),
            insert: async (row: unknown) => {
              inserted.push(row);
              return { error: null };
            },
          };
        }
        return {};
      },
    };

    const result = await extractAndStoreMemories({
      supabaseAdmin: mockSupabase as never,
      userId: "u1",
      characterId: "ch1",
      conversationId: "c1",
      completeFn: async () =>
        JSON.stringify({
          memories: [{ content: "Sam loves jazz.", type: "preference", importance: 4 }],
        }),
      embedBatchFn: async () => {
        throw new Error("Embedding service down");
      },
    });

    expect(result.saved).toBe(1);
    expect(inserted).toHaveLength(1);
  });
});
