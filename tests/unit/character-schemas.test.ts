import { describe, expect, it } from "vitest";
import { characterInputSchema } from "@/lib/characters/schemas";

const validCard = {
  name: "Lyra Vance",
  tagline: "Neon cyber-courier in New Kyoto.",
  avatar_url: null,
  age: 26,
  genres: ["sci-fi", "mystery"],
  visibility: "public",
  content_rating: "general",
  personality:
    "Sharp-witted, paranoid about surveillance, and fiercely loyal once you earn her trust.",
  backstory: "Former orbital data-runner who faked her own decommission.",
  speaking_style: "Crisp and street-smart.",
  greeting: "You are late, and the rain is ruining my coat.",
  alternate_greetings: [],
  scenario: "A flickering noodle stall under the monorail.",
  example_dialogues: [
    { user: "Are we clear?", character: "For the next five minutes, yes." },
  ],
  confirmFictionalAdult: true,
};

describe("characterInputSchema", () => {
  it("accepts a valid character card", () => {
    expect(characterInputSchema.safeParse(validCard).success).toBe(true);
  });

  it("rejects age under 18 and missing confirmation checkbox", () => {
    expect(
      characterInputSchema.safeParse({ ...validCard, age: 17 }).success
    ).toBe(false);
    expect(
      characterInputSchema.safeParse({
        ...validCard,
        confirmFictionalAdult: false,
      }).success
    ).toBe(false);
  });

  it("enforces genre limits and personality minimum length", () => {
    expect(
      characterInputSchema.safeParse({ ...validCard, genres: [] }).success
    ).toBe(false);
    expect(
      characterInputSchema.safeParse({
        ...validCard,
        genres: ["sci-fi", "mystery", "drama", "action", "comedy", "romance"],
      }).success
    ).toBe(false);
    expect(
      characterInputSchema.safeParse({ ...validCard, personality: "Too short" })
        .success
    ).toBe(false);
  });
});
