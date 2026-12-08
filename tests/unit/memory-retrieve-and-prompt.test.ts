import { describe, expect, it } from "vitest";
import { buildPrompt } from "@/lib/llm/promptBuilder";
import { retrieveMemories, scoreMemory } from "@/lib/memory/retrieve";

const character = {
  name: "Lyra Vance",
  age: 26,
  personality: "Sharp-witted and loyal.",
  backstory: "Former orbital data-runner.",
  speaking_style: "Crisp and dry.",
  scenario: "Rainy noodle stall.",
  genres: ["sci-fi", "mystery"],
};

describe("memory retrieval, ranking, and fallbacks", () => {
  it("ranks memories with similarity + importance + recency", () => {
    const now = new Date("2026-12-08T00:00:00Z");
    const high = scoreMemory(
      {
        similarity: 0.9,
        importance: 5,
        last_used_at: "2026-12-07T00:00:00Z",
        created_at: "2026-12-01T00:00:00Z",
      },
      now
    );
    const low = scoreMemory(
      {
        similarity: 0.4,
        importance: 1,
        last_used_at: null,
        created_at: "2026-10-01T00:00:00Z",
      },
      now
    );
    expect(high).toBeGreaterThan(low);
  });

  it("falls back to recent high-importance + pinned memories when embedding fails", async () => {
    const mockSupabase = {
      from(table: string) {
        if (table === "user_character_state") {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: {
                      memory_enabled: true,
                      relationship_stage: "friend",
                      mood: "warm",
                      relationship_note: "Trusts Sam.",
                    },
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
                eq: () => ({
                  order: () => ({
                    order: () => ({
                      limit: async () => ({
                        data: [
                          {
                            id: "pin-1",
                            content: "Sam is a night-shift paramedic.",
                            type: "fact",
                            importance: 5,
                            pinned: true,
                            last_used_at: null,
                            created_at: "2026-12-01T00:00:00Z",
                          },
                        ],
                      }),
                    }),
                  }),
                }),
                order: () => ({
                  order: () => ({
                    limit: async () => ({
                      data: [
                        {
                          id: "mem-2",
                          content: "Sam loves jazz.",
                          type: "preference",
                          importance: 4,
                          pinned: false,
                          last_used_at: null,
                          created_at: "2026-12-02T00:00:00Z",
                        },
                      ],
                    }),
                  }),
                }),
              }),
            }),
          }),
          update: () => ({ in: async () => ({ error: null }) }),
        };
      },
    };

    const res = await retrieveMemories({
      supabase: mockSupabase as never,
      userId: "u1",
      characterId: "ch1",
      queryText: "Tell me about music",
      embedFn: async () => {
        throw new Error("Embedding down");
      },
    });

    expect(res.enabled).toBe(true);
    expect(res.memories.map((m) => m.id)).toEqual(["pin-1", "mem-2"]);
  });

  it("300-message simulation: recalls Sam's jazz fact in a new conversation within token budget", () => {
    const recent300 = Array.from({ length: 300 }).map((_, idx) => ({
      id: `m-${idx + 1}`,
      role: (idx % 2 === 0 ? "user" : "assistant") as "user" | "assistant",
      content:
        idx === 4
          ? "My name is Sam and I love jazz."
          : `Turn ${idx + 1} casual dialogue in New Kyoto.`,
      is_selected: true,
    }));

    // New conversation with same character only has the latest question, plus retrieved memory
    const { messages, usedTokens } = buildPrompt({
      character,
      userProfile: { display_name: "Sam" },
      conversation: { summary: "", scenario_override: null },
      recentMessages: [recent300[299]!],
      adultMode: false,
      relationshipState: {
        memory_enabled: true,
        relationship_stage: "friend",
        mood: "relaxed",
        relationship_note: "Sam and Lyra share a love of late-night music.",
      },
      memories: [
        { id: "mem-jazz", content: "Sam loves jazz music." },
        { id: "mem-esc", content: "User likes {{braces}} and\u0007 music." },
      ],
      maxContextTokens: 4096,
      maxOutputTokens: 600,
    });

    const systemContents = messages
      .filter((m) => m.role === "system")
      .map((m) => m.content)
      .join("\n");

    expect(systemContents).toContain("Relationship status: friend.");
    expect(systemContents).toContain("Sam loves jazz music.");
    expect(systemContents).toContain("\\{\\{braces\\}\\}");
    expect(usedTokens).toBeLessThanOrEqual(4096 - 600 - 300);
  });
});
