import { z } from "zod";

export const GENRE_OPTIONS = [
  { slug: "romance", label: "Romance" },
  { slug: "fantasy", label: "Fantasy" },
  { slug: "slice-of-life", label: "Slice of Life" },
  { slug: "school", label: "School" },
  { slug: "isekai", label: "Isekai" },
  { slug: "sci-fi", label: "Sci-Fi" },
  { slug: "horror", label: "Horror" },
  { slug: "comedy", label: "Comedy" },
  { slug: "adventure", label: "Adventure" },
  { slug: "mystery", label: "Mystery" },
  { slug: "drama", label: "Drama" },
  { slug: "action", label: "Action" },
  { slug: "supernatural", label: "Supernatural" },
  { slug: "historical", label: "Historical" },
  { slug: "villain", label: "Villain" },
  { slug: "enemies-to-lovers", label: "Enemies to Lovers" },
] as const;

export type GenreSlug = (typeof GENRE_OPTIONS)[number]["slug"];

export const ALLOWED_GENRE_SLUGS = [
  "romance",
  "fantasy",
  "slice-of-life",
  "school",
  "isekai",
  "sci-fi",
  "horror",
  "comedy",
  "adventure",
  "mystery",
  "drama",
  "action",
  "supernatural",
  "historical",
  "villain",
  "enemies-to-lovers",
] as const;

export const GENRE_LABEL_MAP: Record<string, string> = Object.fromEntries(
  GENRE_OPTIONS.map((g) => [g.slug, g.label])
);

export function getGenreLabel(slug: string): string {
  return GENRE_LABEL_MAP[slug] ?? slug;
}

export const exampleDialogueSchema = z.object({
  user: z
    .string()
    .trim()
    .min(1, "User line cannot be empty.")
    .max(400, "User line must be 400 characters or fewer."),
  character: z
    .string()
    .trim()
    .min(1, "Character line cannot be empty.")
    .max(600, "Character line must be 600 characters or fewer."),
});

export type ExampleDialogue = z.infer<typeof exampleDialogueSchema>;

export const characterInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Name is required.")
    .max(50, "Name must be 50 characters or fewer."),
  tagline: z
    .string()
    .trim()
    .max(120, "Tagline must be 120 characters or fewer.")
    .optional()
    .default(""),
  avatar_url: z.string().trim().nullable().optional().default(null),
  age: z.coerce
    .number()
    .int("Age must be a whole number.")
    .min(18, "Character must be at least 18 years old.")
    .max(9999, "Age must be 9999 or less."),
  genres: z
    .array(z.enum(ALLOWED_GENRE_SLUGS))
    .min(1, "Select at least 1 genre.")
    .max(5, "Select up to 5 genres."),
  visibility: z.enum(["public", "private"]).default("public"),
  content_rating: z.enum(["general", "mature"]).default("general"),
  personality: z
    .string()
    .trim()
    .min(20, "Personality must be at least 20 characters.")
    .max(2000, "Personality must be 2000 characters or fewer."),
  backstory: z
    .string()
    .trim()
    .max(3000, "Backstory must be 3000 characters or fewer.")
    .optional()
    .default(""),
  speaking_style: z
    .string()
    .trim()
    .max(500, "Speaking style must be 500 characters or fewer.")
    .optional()
    .default(""),
  greeting: z
    .string()
    .trim()
    .min(1, "Greeting is required.")
    .max(1500, "Greeting must be 1500 characters or fewer."),
  alternate_greetings: z
    .array(
      z
        .string()
        .trim()
        .min(1, "Alternate greeting cannot be empty.")
        .max(1500, "Alternate greeting must be 1500 characters or fewer.")
    )
    .max(3, "Up to 3 alternate greetings allowed.")
    .optional()
    .default([]),
  scenario: z
    .string()
    .trim()
    .max(1000, "Scenario must be 1000 characters or fewer.")
    .optional()
    .default(""),
  example_dialogues: z
    .array(exampleDialogueSchema)
    .max(5, "Up to 5 example dialogues allowed.")
    .optional()
    .default([]),
  confirmFictionalAdult: z.literal(true, {
    errorMap: () => ({
      message:
        "You must confirm this is a fictional adult character, not a real person.",
    }),
  }),
});

export type CharacterInput = z.infer<typeof characterInputSchema>;
