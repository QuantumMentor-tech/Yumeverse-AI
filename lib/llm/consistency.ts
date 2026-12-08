import type { LlmMessage } from "@/lib/llm/types";
import {
  sanitizeTemplateValue,
  type PromptCharacter,
} from "@/lib/llm/promptBuilder";

export function shouldInsertReminder(assistantTurnCount: number): boolean {
  return assistantTurnCount > 0 && assistantTurnCount % 12 === 0;
}

export function buildCharacterReminder(
  character: Pick<PromptCharacter, "name" | "personality" | "speaking_style" | "scenario">,
  scenarioOverride?: string | null
): LlmMessage {
  const name = sanitizeTemplateValue(character.name);
  const traits = sanitizeTemplateValue(character.personality)
    .split(/[,.;]+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 3)
    .join(", ");
  const style = sanitizeTemplateValue(character.speaking_style).slice(0, 140);
  const scene = sanitizeTemplateValue(scenarioOverride ?? character.scenario).slice(0, 160);

  const parts = [
    `Voice reminder for ${name}:`,
    traits ? `Key traits: ${traits}.` : "",
    style ? `Speaking style: ${style}.` : "",
    scene ? `Current scene: ${scene}.` : "",
  ].filter(Boolean);

  return {
    role: "system",
    content: parts.join(" "),
  };
}

export function insertReminderBeforeLastUser(
  messages: LlmMessage[],
  reminder: LlmMessage
): LlmMessage[] {
  const lastUserIdx = [...messages]
    .reverse()
    .findIndex((m) => m.role === "user");
  if (lastUserIdx === -1) return [...messages, reminder];

  const insertAt = messages.length - 1 - lastUserIdx;
  return [
    ...messages.slice(0, insertAt),
    reminder,
    ...messages.slice(insertAt),
  ];
}

function tokenizeWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s']/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function fourWordShingles(words: string[]): Set<string> {
  const set = new Set<string>();
  for (let i = 0; i <= words.length - 4; i++) {
    set.add(`${words[i]} ${words[i + 1]} ${words[i + 2]} ${words[i + 3]}`);
  }
  return set;
}

export function computeFourWordShingleOverlap(a: string, b: string): number {
  const wordsA = tokenizeWords(a);
  const wordsB = tokenizeWords(b);
  if (wordsA.length < 4 || wordsB.length < 4) return 0;

  const shinglesA = fourWordShingles(wordsA);
  const shinglesB = fourWordShingles(wordsB);
  if (shinglesA.size === 0) return 0;

  let overlap = 0;
  Array.from(shinglesA).forEach((s) => {
    if (shinglesB.has(s)) overlap += 1;
  });

  return overlap / shinglesA.size;
}

export function hasMatchingFirstFiveWords(a: string, b: string): boolean {
  const wordsA = tokenizeWords(a).slice(0, 5);
  const wordsB = tokenizeWords(b).slice(0, 5);
  if (wordsA.length < 5 || wordsB.length < 5) return false;
  return wordsA.every((w, i) => w === wordsB[i]);
}

export function isRepetitiveReply(
  candidate: string,
  recentAssistantReplies: string[]
): boolean {
  const lastThree = recentAssistantReplies.slice(-3);
  return lastThree.some(
    (prev) =>
      computeFourWordShingleOverlap(candidate, prev) > 0.35 ||
      hasMatchingFirstFiveWords(candidate, prev)
  );
}

export function trimSpeakingForUser(
  reply: string,
  userDisplayName: string
): { text: string; trimmed: boolean } {
  const escapedName = userDisplayName
    .trim()
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const linePrefixes = ["user", ...(escapedName ? [escapedName] : [])];
  const prefixRegex = new RegExp(
    `(?:^|\\n)\\s*(?:\\*{1,2})?(?:${linePrefixes.join("|")})(?:\\*{1,2})?\\s*:`,
    "i"
  );

  const actionUserRegex =
    /(?:^|\n)\s*\*(?:you|user)\s+(?:say|ask|reply|nod|smile|walk|step|look|whisper|answer)[^*\n]*\*/i;

  const match1 = prefixRegex.exec(reply);
  const match2 = actionUserRegex.exec(reply);

  const cutIndices = [match1?.index, match2?.index].filter(
    (n): n is number => typeof n === "number"
  );

  if (cutIndices.length === 0) {
    return { text: reply, trimmed: false };
  }

  const cutAt = Math.min(...cutIndices);
  const kept = reply.slice(0, cutAt).trimEnd();
  return {
    text: kept.length > 0 ? kept : reply,
    trimmed: kept.length > 0,
  };
}

export function getLengthGuardKind(
  text: string
): "too_short" | "too_long" | null {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  if (words < 8) return "too_short";
  if (words > 450) return "too_long";
  return null;
}
