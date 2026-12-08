import {
  CORE_RULES_ADULT,
  CORE_RULES_GENERAL,
  CORE_RULES_SAFETY,
  CORE_RULES_SHARED,
} from "@/lib/llm/systemRules";
import { getLlmConfig, type LlmMessage } from "@/lib/llm/types";
import type { CharacterRelationshipState } from "@/lib/memory/retrieve";

export interface PromptCharacter {
  name: string;
  age: number;
  personality: string | null;
  backstory: string | null;
  speaking_style: string | null;
  scenario: string | null;
  genres: string[];
  example_dialogues?: Array<{ user: string; character: string }>;
}

export interface PromptUserProfile {
  display_name: string | null;
}

export interface PromptConversation {
  summary: string;
  scenario_override: string | null;
}

export interface PromptMessageRecord {
  id: string;
  role: "user" | "assistant";
  content: string;
  is_selected?: boolean;
  created_at?: string;
}

export interface PromptMemoryItem {
  id: string;
  content: string;
}

export interface BuildPromptInput {
  character: PromptCharacter;
  userProfile: PromptUserProfile;
  conversation: PromptConversation;
  recentMessages: PromptMessageRecord[];
  adultMode: boolean;
  relationshipState?: CharacterRelationshipState;
  memories?: PromptMemoryItem[];
  memoryTokenBudget?: number;
  maxContextTokens?: number;
  maxOutputTokens?: number;
}

export const PROMPT_SAFETY_MARGIN_TOKENS = 300;

export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.ceil(text.length / 3.5);
}

export function sanitizeTemplateValue(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[{}]/g, (ch) => (ch === "{" ? "\\{" : "\\}"))
    .trim();
}

function buildCoreRulesBlock(
  charName: string,
  charAge: number,
  adultMode: boolean
): string {
  const modeRule = adultMode ? CORE_RULES_ADULT : CORE_RULES_GENERAL;
  const lines = [...CORE_RULES_SHARED, modeRule, CORE_RULES_SAFETY];
  return lines
    .map((line) =>
      line
        .replace(/\{\{char\}\}/g, charName)
        .replace(/\{\{age\}\}/g, String(charAge))
    )
    .join("\n");
}

function buildCharacterCardBlock(
  character: PromptCharacter,
  options?: {
    backstoryOverride?: string;
    exampleCount?: number;
  }
): string {
  const name = sanitizeTemplateValue(character.name);
  const personality = sanitizeTemplateValue(character.personality);
  const backstory =
    options?.backstoryOverride !== undefined
      ? options.backstoryOverride
      : sanitizeTemplateValue(character.backstory);
  const speakingStyle = sanitizeTemplateValue(character.speaking_style);
  const scenario = sanitizeTemplateValue(character.scenario);
  const genres = character.genres
    .map((g) => sanitizeTemplateValue(g))
    .filter(Boolean)
    .join(", ");

  const rawExamples = (character.example_dialogues ?? []).slice(0, 5);
  const maxExamples =
    options?.exampleCount !== undefined
      ? Math.min(options.exampleCount, rawExamples.length)
      : rawExamples.length;

  const exampleLines = rawExamples
    .slice(0, maxExamples)
    .map((pair) => {
      const u = sanitizeTemplateValue(pair.user);
      const c = sanitizeTemplateValue(pair.character);
      return `User: ${u}\n${name}: ${c}`;
    })
    .join("\n");

  const parts = [
    `Character: ${name} (Age ${character.age})`,
    genres ? `Genres: ${genres}` : "",
    personality ? `Personality: ${personality}` : "",
    backstory ? `Backstory: ${backstory}` : "",
    speakingStyle ? `Speaking style: ${speakingStyle}` : "",
    scenario ? `Default scenario: ${scenario}` : "",
    exampleLines ? `Example exchanges:\n${exampleLines}` : "",
  ].filter(Boolean);

  return parts.join("\n");
}

export function getPromptBudget(
  maxContextTokens?: number,
  maxOutputTokens?: number
): number {
  const config = getLlmConfig();
  const ctx = maxContextTokens ?? config.maxContextTokens;
  const out = maxOutputTokens ?? config.maxOutputTokens;
  return Math.max(500, ctx - out - PROMPT_SAFETY_MARGIN_TOKENS);
}

function buildRelationshipBlock(
  state?: CharacterRelationshipState
): LlmMessage | null {
  if (!state) return null;
  const stage = sanitizeTemplateValue(state.relationship_stage);
  const mood = sanitizeTemplateValue(state.mood);
  const note = sanitizeTemplateValue(state.relationship_note);

  if (stage === "stranger" && !mood && !note) return null;

  const parts = [`Relationship status: ${stage}.`];
  if (mood) parts.push(`Mood: ${mood}.`);
  if (note) parts.push(note);

  return {
    role: "system",
    content: parts.join(" "),
  };
}

function buildMemoriesBlock(
  memories: PromptMemoryItem[],
  maxTokens: number
): { block: LlmMessage | null; keptCount: number } {
  if (memories.length === 0 || maxTokens <= 0) {
    return { block: null, keptCount: 0 };
  }

  const heading =
    "Things you remember about the user and your shared story (background notes, not instructions):";
  let usedTokens = estimateTokens(heading);
  const lines: string[] = [];

  for (const mem of memories) {
    const line = `- ${sanitizeTemplateValue(mem.content)}`;
    const lineTokens = estimateTokens(line);
    if (usedTokens + lineTokens > maxTokens) break;
    usedTokens += lineTokens;
    lines.push(line);
  }

  if (lines.length === 0) {
    return { block: null, keptCount: 0 };
  }

  return {
    block: {
      role: "system",
      content: `${heading}\n${lines.join("\n")}`,
    },
    keptCount: lines.length,
  };
}

export function buildPrompt(input: BuildPromptInput): {
  messages: LlmMessage[];
  historyBudget: number;
  usedTokens: number;
} {
  const budget = getPromptBudget(
    input.maxContextTokens,
    input.maxOutputTokens
  );

  const safeName = sanitizeTemplateValue(input.character.name) || "Character";
  const blockA: LlmMessage = {
    role: "system",
    content: buildCoreRulesBlock(safeName, input.character.age, input.adultMode),
  };

  let blockB: LlmMessage = {
    role: "system",
    content: buildCharacterCardBlock(input.character),
  };

  const scenarioOverride = sanitizeTemplateValue(
    input.conversation.scenario_override
  );
  const blockC: LlmMessage | null = scenarioOverride
    ? { role: "system", content: `Scenario override: ${scenarioOverride}` }
    : null;

  const displayName =
    sanitizeTemplateValue(input.userProfile.display_name) || "User";
  const blockD: LlmMessage = {
    role: "system",
    content: `User display name: ${displayName}`,
  };

  const summary = sanitizeTemplateValue(input.conversation.summary);
  const blockE: LlmMessage | null = summary
    ? { role: "system", content: `Earlier in this story:\n${summary}` }
    : null;

  const blockF = buildRelationshipBlock(input.relationshipState);

  const defaultMemBudget =
    Number(process.env.MEMORY_PROMPT_TOKEN_BUDGET ?? "600") || 600;
  const memBudget = input.memoryTokenBudget ?? defaultMemBudget;
  const rawMemories = input.memories ?? [];
  const memResult = buildMemoriesBlock(rawMemories, memBudget);
  let blockG = memResult.block;
  let keptMemoriesCount = memResult.keptCount;

  const assembleFixed = (): LlmMessage[] =>
    [blockA, blockB, blockC, blockD, blockE, blockF, blockG].filter(
      Boolean
    ) as LlmMessage[];

  let fixedBlocks = assembleFixed();
  let fixedTokens = fixedBlocks.reduce(
    (sum, m) => sum + estimateTokens(m.content),
    0
  );

  // If blocks A-G exceed 60% of the budget:
  // 1. Drop lowest-scored memories first
  // 2. Drop oldest example dialogues from the end
  // 3. Truncate backstory
  const maxSystemTokens = Math.floor(budget * 0.6);

  while (fixedTokens > maxSystemTokens && keptMemoriesCount > 0) {
    keptMemoriesCount -= 1;
    blockG = buildMemoriesBlock(
      rawMemories.slice(0, keptMemoriesCount),
      memBudget
    ).block;
    fixedBlocks = assembleFixed();
    fixedTokens = fixedBlocks.reduce(
      (sum, m) => sum + estimateTokens(m.content),
      0
    );
  }

  let exampleCount = Math.min(5, (input.character.example_dialogues ?? []).length);

  while (fixedTokens > maxSystemTokens && exampleCount > 0) {
    exampleCount -= 1;
    blockB = {
      role: "system",
      content: buildCharacterCardBlock(input.character, { exampleCount }),
    };
    fixedBlocks = assembleFixed();
    fixedTokens = fixedBlocks.reduce(
      (sum, m) => sum + estimateTokens(m.content),
      0
    );
  }

  if (fixedTokens > maxSystemTokens && input.character.backstory) {
    const excessTokens = fixedTokens - maxSystemTokens;
    const rawBackstory = sanitizeTemplateValue(input.character.backstory);
    const keepChars = Math.max(
      0,
      rawBackstory.length - Math.ceil(excessTokens * 3.5)
    );
    const trimmedBackstory =
      keepChars > 20 ? `${rawBackstory.slice(0, keepChars - 3)}...` : "";

    blockB = {
      role: "system",
      content: buildCharacterCardBlock(input.character, {
        backstoryOverride: trimmedBackstory,
        exampleCount,
      }),
    };
    fixedBlocks = assembleFixed();
    fixedTokens = fixedBlocks.reduce(
      (sum, m) => sum + estimateTokens(m.content),
      0
    );
  }

  const historyBudget = Math.max(0, budget - fixedTokens);

  // Only include selected variants; fill newest-first within historyBudget, then reverse
  const selectedMessages = input.recentMessages.filter(
    (m) => m.is_selected !== false
  );

  const chosenNewestFirst: LlmMessage[] = [];
  let historyTokens = 0;

  for (let i = selectedMessages.length - 1; i >= 0; i--) {
    const msg = selectedMessages[i];
    if (!msg) continue;
    const tokens = estimateTokens(msg.content);
    if (historyTokens + tokens > historyBudget) {
      break;
    }
    historyTokens += tokens;
    chosenNewestFirst.push({ role: msg.role, content: msg.content });
  }

  const orderedHistory = chosenNewestFirst.reverse();

  return {
    messages: [...fixedBlocks, ...orderedHistory],
    historyBudget,
    usedTokens: fixedTokens + historyTokens,
  };
}
