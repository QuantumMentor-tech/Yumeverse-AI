import { z } from "zod";
import {
  ALLOWED_GENRE_SLUGS,
  type GenreSlug,
} from "@/lib/characters/schemas";

export const draftRequestSchema = z.object({
  idea: z
    .string()
    .trim()
    .min(3, "Please enter a short character idea (at least 3 characters).")
    .max(300, "Idea must be 300 characters or fewer."),
  genres: z
    .array(z.enum(ALLOWED_GENRE_SLUGS))
    .max(5, "Select up to 5 genre hints.")
    .optional()
    .default([]),
});

export const draftOutputSchema = z.object({
  name: z.string().trim().min(1).max(50),
  tagline: z.string().trim().max(120),
  age: z.number().int().min(18).max(9999),
  personality: z.string().trim().min(20).max(2000),
  backstory: z.string().trim().max(3000),
  speaking_style: z.string().trim().max(500),
  greeting: z.string().trim().min(1).max(1500),
  scenario: z.string().trim().max(1000),
  genres: z.array(z.enum(ALLOWED_GENRE_SLUGS)).min(1).max(5),
  example_dialogues: z
    .array(
      z.object({
        user: z.string().trim().min(1).max(400),
        character: z.string().trim().min(1).max(600),
      })
    )
    .max(5),
});

export type DraftOutput = z.infer<typeof draftOutputSchema>;

function clampStr(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}

export function coerceGenres(rawGenres: unknown): GenreSlug[] {
  if (!Array.isArray(rawGenres)) return ["fantasy"];
  const allowedSet = new Set<string>(ALLOWED_GENRE_SLUGS);
  const matched: GenreSlug[] = [];

  for (const item of rawGenres) {
    if (typeof item !== "string") continue;
    const slug = item.trim().toLowerCase().replace(/\s+/g, "-");
    if (allowedSet.has(slug) && !matched.includes(slug as GenreSlug)) {
      matched.push(slug as GenreSlug);
    }
    if (matched.length >= 5) break;
  }

  return matched.length > 0 ? matched : ["fantasy"];
}

export function stripCodeFencesAndExtractJson(raw: string): string {
  const trimmed = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

export function parseAndCoerceDraftJson(rawText: string): DraftOutput | null {
  try {
    const jsonStr = stripCodeFencesAndExtractJson(rawText);
    const parsed = JSON.parse(jsonStr) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") return null;

    const rawAge = Number(parsed.age);
    const age =
      Number.isFinite(rawAge) && rawAge >= 18
        ? Math.min(9999, Math.round(rawAge))
        : 24;

    const rawExamples = Array.isArray(parsed.example_dialogues)
      ? parsed.example_dialogues
          .slice(0, 5)
          .map((item) => {
            if (!item || typeof item !== "object") return null;
            const rec = item as Record<string, unknown>;
            const user = clampStr(rec.user, 400);
            const character = clampStr(rec.character, 600);
            if (!user || !character) return null;
            return { user, character };
          })
          .filter((x): x is { user: string; character: string } => x !== null)
      : [];

    const candidate = {
      name: clampStr(parsed.name, 50),
      tagline: clampStr(parsed.tagline, 120),
      age,
      personality: clampStr(parsed.personality, 2000),
      backstory: clampStr(parsed.backstory, 3000),
      speaking_style: clampStr(parsed.speaking_style, 500),
      greeting: clampStr(parsed.greeting, 1500),
      scenario: clampStr(parsed.scenario, 1000),
      genres: coerceGenres(parsed.genres),
      example_dialogues: rawExamples,
    };

    const validated = draftOutputSchema.safeParse(candidate);
    return validated.success ? validated.data : null;
  } catch {
    return null;
  }
}
