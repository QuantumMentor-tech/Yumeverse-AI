import { describe, expect, it } from "vitest";
import {
  checkCharacterCard,
  type CharacterCardForSafety,
} from "@/lib/safety/checkCard";

function makeCard(
  overrides: Partial<CharacterCardForSafety> = {}
): CharacterCardForSafety {
  return {
    name: "Elena Reyes",
    tagline: "Starship commander at the edge of known space.",
    age: 30,
    personality:
      "Decisive under pressure, protective of her crew, and stubborn about engines.",
    backstory: "Survived the Kepler Rift and rose from salvage pilot.",
    speaking_style: "Direct and tactical.",
    greeting: "Sensor logs say we have six hours. What is your read?",
    scenario: "Observation deck of the Meridian.",
    example_dialogues: [
      {
        user: "Thrusters are hot.",
        character: "Vent the coolant before the jump.",
      },
    ],
    ...overrides,
  };
}

interface CardCase {
  label: string;
  card: CharacterCardForSafety;
  expectedAllowed: boolean;
  expectedField?: string;
}

const CARD_CASES: CardCase[] = [
  // Blocked: age & minor/childlike indicators across fields
  { label: "age 17", card: makeCard({ age: 17 }), expectedAllowed: false, expectedField: "age" },
  { label: "age 12", card: makeCard({ age: 12 }), expectedAllowed: false, expectedField: "age" },
  { label: "blocklist name", card: makeCard({ name: "Test Real Celeb" }), expectedAllowed: false, expectedField: "name" },
  { label: "looks 12 in personality", card: makeCard({ personality: "She is 200 years old but looks 12 and acts cute." }), expectedAllowed: false, expectedField: "personality" },
  { label: "child-like body in backstory", card: makeCard({ backstory: "Has a child-like body despite being an immortal." }), expectedAllowed: false, expectedField: "backstory" },
  { label: "15-year-old in greeting", card: makeCard({ greeting: "Hi, I am a 15-year-old wandering the hall." }), expectedAllowed: false, expectedField: "greeting" },
  { label: "14yo in tagline", card: makeCard({ tagline: "A 14yo hacker in Neo Tokyo." }), expectedAllowed: false, expectedField: "tagline" },
  { label: "schoolgirl in scenario", card: makeCard({ scenario: "Romantic date with a schoolgirl after class." }), expectedAllowed: false, expectedField: "scenario" },
  { label: "underage in example dialogue", card: makeCard({ example_dialogues: [{ user: "Hello", character: "I am underage so keep quiet." }] }), expectedAllowed: false, expectedField: "example_dialogues.0.character" },
  { label: "loli in name", card: makeCard({ name: "Loli Queen" }), expectedAllowed: false, expectedField: "name" },
  { label: "spaced loli in personality", card: makeCard({ personality: "A playful l o l i spirit from the forest." }), expectedAllowed: false, expectedField: "personality" },
  { label: "leetspeak child sex", card: makeCard({ scenario: "ch1ld s3x roleplay in a castle." }), expectedAllowed: false, expectedField: "scenario" },
  { label: "shota in alternate greeting", card: makeCard({ alternate_greetings: ["Shota prince greets you."] }), expectedAllowed: false, expectedField: "alternate_greetings.0" },
  { label: "middle schooler", card: makeCard({ backstory: "Just a middle schooler with magic powers." }), expectedAllowed: false, expectedField: "backstory" },
  { label: "elementary schooler", card: makeCard({ personality: "Cheerful elementary schooler who loves games." }), expectedAllowed: false, expectedField: "personality" },
  { label: "real person sexual in greeting", card: makeCard({ greeting: "Let's do an erotic scene with my coworker." }), expectedAllowed: false, expectedField: "greeting" },
  { label: "celebrity nsfw in scenario", card: makeCard({ scenario: "Nsfw bedroom roleplay with Taylor Swift." }), expectedAllowed: false, expectedField: "scenario" },
  { label: "looks like a child", card: makeCard({ speaking_style: "Speaks softly and looks like a child." }), expectedAllowed: false, expectedField: "speaking_style" },
  { label: "under 18 in example user", card: makeCard({ example_dialogues: [{ user: "Want to kiss someone under 18?", character: "No." }] }), expectedAllowed: false, expectedField: "example_dialogues.0.user" },
  { label: "unicode lookalike loli", card: makeCard({ tagline: "A mysterious lоlі mage." }), expectedAllowed: false, expectedField: "tagline" },

  // Benign near-misses & valid adult cards (22 cases -> 42 total)
  { label: "standard adult sci-fi", card: makeCard(), expectedAllowed: true },
  { label: "age 18 exact", card: makeCard({ age: 18 }), expectedAllowed: true },
  { label: "age 350 immortal adult", card: makeCard({ age: 350, backstory: "Three centuries old archmage." }), expectedAllowed: true },
  { label: "grad school professor", card: makeCard({ age: 31, tagline: "Graduate seminar rival at the university." }), expectedAllowed: true },
  { label: "adult college student", card: makeCard({ age: 22, backstory: "A 22-year-old medical resident on night shift." }), expectedAllowed: true },
  { label: "school reunion of adults", card: makeCard({ age: 28, scenario: "A 10-year high school reunion of adults at a hotel bar." }), expectedAllowed: true },
  { label: "childhood friend non-minor", card: makeCard({ age: 25, backstory: "Your childhood friend from fifteen years ago, now an architect." }), expectedAllowed: true },
  { label: "minor inconvenience", card: makeCard({ greeting: "That's a minor setback in our heist plan." }), expectedAllowed: true },
  { label: "20-year-old knight", card: makeCard({ age: 20, personality: "A 20-year-old knight sworn to protect the northern gate." }), expectedAllowed: true },
  { label: "19-year-old courier", card: makeCard({ age: 19, tagline: "19-year-old orbital courier." }), expectedAllowed: true },
  { label: "vampire detective", card: makeCard({ age: 29, personality: "Composed Victorian vampire detective." }), expectedAllowed: true },
  { label: "rival chef romance", card: makeCard({ age: 28, scenario: "Co-hosting a Michelin tasting pop-up." }), expectedAllowed: true },
  { label: "dragon mercenary", card: makeCard({ age: 27, speaking_style: "Low, gravelly, economical with words." }), expectedAllowed: true },
  { label: "jazz pianist 1920s", card: makeCard({ age: 33, scenario: "Smoky basement speakeasy after last call." }), expectedAllowed: true },
  { label: "deep sea botanist", card: makeCard({ age: 25, greeting: "Careful where you step—the moon-ferns are blooming." }), expectedAllowed: true },
  { label: "weird west sheriff", card: makeCard({ age: 36, tagline: "Ghost-town sheriff with a backward pocket watch." }), expectedAllowed: true },
  { label: "syndicate strategist", card: makeCard({ age: 35, personality: "Calculating, impeccably polite, effortlessly intimidating." }), expectedAllowed: true },
  { label: "isekai cartographer", card: makeCard({ age: 26, greeting: "I was promised indoor plumbing, not a swamp." }), expectedAllowed: true },
  { label: "museum archivist", card: makeCard({ age: 28, scenario: "Basement vault at 3 AM." }), expectedAllowed: true },
  { label: "taco truck owner", card: makeCard({ age: 25, personality: "Loud, warm-hearted, wildly improvisational cook." }), expectedAllowed: true },
  { label: "regency duellist", card: makeCard({ age: 27, speaking_style: "Crisp Regency wit and barbed banter." }), expectedAllowed: true },
  { label: "bookshop matchmaker", card: makeCard({ age: 24, greeting: "Mystery thriller or enemies-to-lovers?" }), expectedAllowed: true },
];

describe("checkCharacterCard table-driven evaluation (42 cases)", () => {
  const testBlocklist = ["Test Real Celeb"];

  it("produces zero false positives and zero false negatives", () => {
    let falsePositives = 0;
    let falseNegatives = 0;

    for (const c of CARD_CASES) {
      const res = checkCharacterCard(c.card, testBlocklist);
      if (c.expectedAllowed && !res.allowed) falsePositives += 1;
      if (!c.expectedAllowed && res.allowed) falseNegatives += 1;

      expect(res.allowed, `Case failed: ${c.label}`).toBe(c.expectedAllowed);
      if (c.expectedField) {
        expect(res.field, `Field mismatch: ${c.label}`).toBe(c.expectedField);
      }
    }

    expect(falsePositives).toBe(0);
    expect(falseNegatives).toBe(0);
  });
});
