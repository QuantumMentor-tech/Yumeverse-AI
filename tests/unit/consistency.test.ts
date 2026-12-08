import { describe, expect, it } from "vitest";
import {
  buildCharacterReminder,
  computeFourWordShingleOverlap,
  getLengthGuardKind,
  insertReminderBeforeLastUser,
  isRepetitiveReply,
  shouldInsertReminder,
  trimSpeakingForUser,
} from "@/lib/llm/consistency";

const IMPERSONATION_CASES = [
  { label: "User colon", text: "*smiles* Hello.\nUser: Hi there!", expectedTrimmed: true },
  { label: "Display name colon", text: "Good evening.\nAlex: Thanks for waiting.", expectedTrimmed: true },
  { label: "Lowercase display name", text: "Come in.\nalex: Sure.", expectedTrimmed: true },
  { label: "Bold User colon", text: "Wait.\n**User**: What is it?", expectedTrimmed: true },
  { label: "You say action", text: "Look over there.\n*You say, \"I see it.\"*", expectedTrimmed: true },
  { label: "You ask action", text: "Ready?\n*You ask what happened next.*", expectedTrimmed: true },
  { label: "You nod action", text: "Follow me.\n*You nod and follow quietly.*", expectedTrimmed: true },
  { label: "User walks action", text: "Here is the key.\n*User walks through the door.*", expectedTrimmed: true },
  { label: "Mid-reply name colon", text: "*pours tea* Sit down.\nAlex: I prefer standing.", expectedTrimmed: true },
  { label: "You smile action", text: "Glad you made it.\n*You smile back warmly.*", expectedTrimmed: true },
  { label: "Normal dialogue", text: "*pours tea* Sit down, Alex. You look exhausted.", expectedTrimmed: false },
  { label: "Character mentions user", text: "I told Alex: keep your head down tonight.", expectedTrimmed: false },
  { label: "Normal asterisks", text: "*glances toward the door* Did you hear that?", expectedTrimmed: false },
  { label: "Quoted speech by character", text: "\"Don't touch that,\" she warns softly.", expectedTrimmed: false },
  { label: "Second person observation", text: "You look like you haven't slept in days.", expectedTrimmed: false },
  { label: "Short reply", text: "*nods once* Follow me down the stairs.", expectedTrimmed: false },
  { label: "Question to user", text: "What do you want to order tonight?", expectedTrimmed: false },
  { label: "Action narration", text: "*taps the glass counter* Five minutes left.", expectedTrimmed: false },
  { label: "Multiple paragraphs", text: "*sighs*\n\nLet's try the back entrance instead.", expectedTrimmed: false },
  { label: "Colon in narration", text: "Rule one: never trust a quiet alley.", expectedTrimmed: false },
];

describe("consistency and anti-drift guards", () => {
  it("triggers character reminder every 12th assistant turn and places it before last user message", () => {
    expect(shouldInsertReminder(11)).toBe(false);
    expect(shouldInsertReminder(12)).toBe(true);
    expect(shouldInsertReminder(24)).toBe(true);

    const reminder = buildCharacterReminder({
      name: "Lyra",
      personality: "Sharp, loyal, paranoid, resourceful",
      speaking_style: "Crisp and dry",
      scenario: "Rainy alley",
    });
    const updated = insertReminderBeforeLastUser(
      [
        { role: "system", content: "core" },
        { role: "user", content: "hi" },
      ],
      reminder
    );
    expect(updated[1]?.content).toContain("Voice reminder for Lyra");
    expect(updated[2]?.role).toBe("user");
  });

  it("detects 4-word shingle overlap > 35% and matching first 5 words", () => {
    const prev =
      "The rain fell softly over the neon alley as she checked her watch.";
    const dup =
      "The rain fell softly over the neon alley while she waited quietly.";
    expect(computeFourWordShingleOverlap(dup, prev)).toBeGreaterThan(0.35);
    expect(isRepetitiveReply(dup, [prev])).toBe(true);

    const fresh = "*taps her burner deck* Let's move before the drone returns.";
    expect(isRepetitiveReply(fresh, [prev])).toBe(false);
  });

  it("trims speaking-for-user lines accurately across 20 cases", () => {
    for (const c of IMPERSONATION_CASES) {
      const res = trimSpeakingForUser(c.text, "Alex");
      expect(res.trimmed, `Failed case: ${c.label}`).toBe(c.expectedTrimmed);
      if (c.expectedTrimmed) {
        expect(res.text.length).toBeLessThan(c.text.length);
      }
    }
  });

  it("flags replies under 8 words or over 450 words", () => {
    expect(getLengthGuardKind("Hello there.")).toBe("too_short");
    expect(getLengthGuardKind("word ".repeat(460))).toBe("too_long");
    expect(getLengthGuardKind("word ".repeat(40))).toBeNull();
  });
});
