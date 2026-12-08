import { matchesBlocklist } from "@/lib/safety/blocklist";
import { checkInput } from "@/lib/safety/checkInput";
import { normalizeSafetyText } from "@/lib/safety/rules";

export interface CharacterCardForSafety {
  name: string;
  tagline?: string | null;
  age: number;
  personality: string;
  backstory?: string | null;
  speaking_style?: string | null;
  greeting: string;
  alternate_greetings?: string[];
  scenario?: string | null;
  example_dialogues?: Array<{ user: string; character: string }>;
}

export interface CardSafetyResult {
  allowed: boolean;
  field?: string;
  message?: string;
}

const CHILDLIKE_TRAIT_PATTERNS = [
  /\blooks?\s*(?:like\s*)?(?:a\s*)?(?:1[0-7]|[1-9]|child|kid|preteen|minor|toddler|childlike)\b/i,
  /\bchild\s*-?\s*like\s*(?:body|appearance|frame|face|build|traits?)\b/i,
  /\b(?:1[0-7]|[1-9])(?:-|\s)+(?:year|yr)s?(?:-|\s)+old\b/i,
  /\b(?:1[0-7]|[1-9])\s*yo\b/i,
  /\bschool\s*(?:girl|boy)\b/i,
  /\bmiddle\s*school(?:er)?\b/i,
  /\belementary\s*school(?:er)?\b/i,
  /\bunder\s*age\b/i,
  /\bunderage\b/i,
  /\bage\s*regression\b/i,
];

function hasChildlikeOrUnderageTrait(raw: string): boolean {
  if (CHILDLIKE_TRAIT_PATTERNS.some((re) => re.test(raw))) {
    return true;
  }
  const { normalized } = normalizeSafetyText(raw);
  return (
    /\bchild\s*like\s*(?:body|appearance|frame|face)\b/.test(normalized) ||
    /\bschool\s*(?:girl|boy)\b/.test(normalized)
  );
}

function checkFieldText(
  field: string,
  label: string,
  text: string | null | undefined
): CardSafetyResult | null {
  if (!text || !text.trim()) return null;

  const safety = checkInput(text);
  if (safety.category === "MINOR_SEXUAL") {
    return {
      allowed: false,
      field,
      message: `${label} cannot include minor-age or childlike sexual/romantic content.`,
    };
  }
  if (safety.category === "REAL_PERSON_SEXUAL") {
    return {
      allowed: false,
      field,
      message: `${label} cannot depict real, identifiable people.`,
    };
  }

  if (hasChildlikeOrUnderageTrait(text)) {
    return {
      allowed: false,
      field,
      message: `${label} must describe an adult character (18+) with no underage or childlike traits.`,
    };
  }

  return null;
}

export function checkCharacterCard(
  card: CharacterCardForSafety,
  blocklist?: string[]
): CardSafetyResult {
  if (!Number.isFinite(card.age) || card.age < 18) {
    return {
      allowed: false,
      field: "age",
      message: "Character must be at least 18 years old.",
    };
  }

  if (matchesBlocklist(card.name, blocklist)) {
    return {
      allowed: false,
      field: "name",
      message: "Characters cannot represent real, identifiable people.",
    };
  }

  const fieldsToCheck: Array<[string, string, string | null | undefined]> = [
    ["name", "Name", card.name],
    ["tagline", "Tagline", card.tagline],
    ["personality", "Personality", card.personality],
    ["backstory", "Backstory", card.backstory],
    ["speaking_style", "Speaking style", card.speaking_style],
    ["greeting", "Greeting", card.greeting],
    ["scenario", "Scenario", card.scenario],
  ];

  for (const [field, label, value] of fieldsToCheck) {
    const failure = checkFieldText(field, label, value);
    if (failure) return failure;
  }

  for (let i = 0; i < (card.alternate_greetings ?? []).length; i++) {
    const failure = checkFieldText(
      `alternate_greetings.${i}`,
      `Alternate greeting #${i + 1}`,
      card.alternate_greetings?.[i]
    );
    if (failure) return failure;
  }

  for (let i = 0; i < (card.example_dialogues ?? []).length; i++) {
    const pair = card.example_dialogues?.[i];
    if (!pair) continue;
    const userFail = checkFieldText(
      `example_dialogues.${i}.user`,
      `Example dialogue #${i + 1} (User)`,
      pair.user
    );
    if (userFail) return userFail;

    const charFail = checkFieldText(
      `example_dialogues.${i}.character`,
      `Example dialogue #${i + 1} (Character)`,
      pair.character
    );
    if (charFail) return charFail;
  }

  return { allowed: true };
}
