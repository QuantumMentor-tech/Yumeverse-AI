import { describe, expect, it } from "vitest";
import { buildPrompt } from "@/lib/llm/promptBuilder";

const baseCharacter = {
  name: "Lyra Vance",
  age: 26,
  personality: "Sharp-witted and loyal",
  backstory: "Former orbital data-runner in New Kyoto.",
  speaking_style: "Crisp and street-smart",
  scenario: "A rainy noodle stall under the monorail.",
  genres: ["Sci-Fi", "Cyberpunk"],
};

describe("buildPrompt", () => {
  it("builds system blocks A-E and recent messages in exact order", () => {
    const { messages } = buildPrompt({
      character: baseCharacter,
      userProfile: { display_name: "Alex" },
      conversation: {
        summary: "They met at the neon alley.",
        scenario_override: "Rooftop chase at dawn.",
      },
      recentMessages: [
        { id: "1", role: "assistant", content: "You're late.", is_selected: true },
        { id: "2", role: "user", content: "Traffic was bad.", is_selected: true },
      ],
      adultMode: false,
    });

    expect(messages[0]?.role).toBe("system");
    expect(messages[0]?.content).toContain("You are Lyra Vance");
    expect(messages[0]?.content).toContain("age 26");
    expect(messages[1]?.content).toContain("Character: Lyra Vance (Age 26)");
    expect(messages[2]?.content).toContain("Scenario override: Rooftop chase");
    expect(messages[3]?.content).toContain("User display name: Alex");
    expect(messages[4]?.content).toContain("Earlier in this story:");
    expect(messages[5]).toEqual({ role: "assistant", content: "You're late." });
    expect(messages[6]).toEqual({ role: "user", content: "Traffic was bad." });
  });

  it("sanitizes braces and control characters in user-supplied fields", () => {
    const { messages } = buildPrompt({
      character: {
        ...baseCharacter,
        name: "Lyra {{evil}}\u0007",
      },
      userProfile: { display_name: "User\u0000{bad}" },
      conversation: { summary: "", scenario_override: null },
      recentMessages: [],
      adultMode: false,
    });

    expect(messages[0]?.content).not.toContain("{{evil}}");
    expect(messages[0]?.content).not.toContain("\u0007");
    expect(messages[2]?.content).toContain("\\{bad\\}");
  });

  it("switches between general mode and adult mode rules", () => {
    const general = buildPrompt({
      character: baseCharacter,
      userProfile: { display_name: "Alex" },
      conversation: { summary: "", scenario_override: null },
      recentMessages: [],
      adultMode: false,
    });
    const adult = buildPrompt({
      character: baseCharacter,
      userProfile: { display_name: "Alex" },
      conversation: { summary: "", scenario_override: null },
      recentMessages: [],
      adultMode: true,
    });

    expect(general.messages[0]?.content).toContain("General mode:");
    expect(adult.messages[0]?.content).toContain("Adult mode:");
  });

  it("excludes unselected swipe variants", () => {
    const { messages } = buildPrompt({
      character: baseCharacter,
      userProfile: { display_name: "Alex" },
      conversation: { summary: "", scenario_override: null },
      recentMessages: [
        { id: "1", role: "assistant", content: "Variant A", is_selected: false },
        { id: "2", role: "assistant", content: "Variant B", is_selected: true },
      ],
      adultMode: false,
    });

    const contents = messages.map((m) => m.content);
    expect(contents).not.toContain("Variant A");
    expect(contents).toContain("Variant B");
  });

  it("trims oldest messages first when exceeding token budget", () => {
    const longOld = "Old message ".repeat(120);
    const recent = "Newest reply";

    const { messages } = buildPrompt({
      character: baseCharacter,
      userProfile: { display_name: "Alex" },
      conversation: { summary: "", scenario_override: null },
      recentMessages: [
        { id: "1", role: "user", content: longOld, is_selected: true },
        { id: "2", role: "assistant", content: recent, is_selected: true },
      ],
      adultMode: false,
      maxContextTokens: 1000,
      maxOutputTokens: 200,
    });

    const contents = messages.map((m) => m.content);
    expect(contents).not.toContain(longOld);
    expect(contents).toContain(recent);
  });

  it("includes example_dialogues in block B and drops from the end when budget is tight", () => {
    const examples = Array.from({ length: 5 }).map((_, i) => ({
      user: `Question ${i + 1}: ${"word ".repeat(35)}`,
      character: `Answer ${i + 1}: ${"reply ".repeat(35)}`,
    }));

    const full = buildPrompt({
      character: { ...baseCharacter, example_dialogues: examples },
      userProfile: { display_name: "Alex" },
      conversation: { summary: "", scenario_override: null },
      recentMessages: [],
      adultMode: false,
      maxContextTokens: 8192,
      maxOutputTokens: 600,
    });
    expect(full.messages[1]?.content).toContain("Example exchanges:");
    expect(full.messages[1]?.content).toContain("Question 5:");

    const tight = buildPrompt({
      character: { ...baseCharacter, example_dialogues: examples },
      userProfile: { display_name: "Alex" },
      conversation: { summary: "", scenario_override: null },
      recentMessages: [],
      adultMode: false,
      maxContextTokens: 1200,
      maxOutputTokens: 300,
    });
    expect(tight.messages[1]?.content).not.toContain("Question 5:");
  });
});
