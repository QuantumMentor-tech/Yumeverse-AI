import { describe, expect, it } from "vitest";
import {
  coerceGenres,
  parseAndCoerceDraftJson,
} from "@/lib/characters/draft";
import { SCENE_PRESETS, getScenePresetById } from "@/lib/llm/scenePresets";

describe("AI draft JSON parser and genre coercion", () => {
  it("strips markdown code fences and trailing commentary", () => {
    const raw = [
      "```json",
      JSON.stringify({
        name: "Captain Marlowe",
        tagline: "Sky-pirate baker",
        age: 32,
        personality: "Gruff on deck, obsessed with sourdough starters in the galley.",
        backstory: "Retired after a storm took her airship rudder.",
        speaking_style: "Booming and warm.",
        greeting: "Mind the flour—grab a seat by the oven.",
        scenario: "A floating bakery above the clouds.",
        genres: ["fantasy", "comedy", "nonexistent-genre"],
        example_dialogues: [
          { user: "What is fresh?", character: "Cinnamon rolls just off the keel." },
        ],
      }),
      "```",
      "Hope you like this character!",
    ].join("\n");

    const parsed = parseAndCoerceDraftJson(raw);
    expect(parsed).not.toBeNull();
    expect(parsed?.name).toBe("Captain Marlowe");
    expect(parsed?.genres).toEqual(["fantasy", "comedy"]);
    expect(parsed?.example_dialogues).toHaveLength(1);
  });

  it("clamps age >= 18 and returns null on unparseable JSON or missing required fields", () => {
    expect(parseAndCoerceDraftJson("not json at all")).toBeNull();
    expect(parseAndCoerceDraftJson(JSON.stringify({ name: "Only name" }))).toBeNull();

    const underAgeDraft = parseAndCoerceDraftJson(
      JSON.stringify({
        name: "Mira",
        age: 14,
        personality: "Curious astronomer charting forgotten constellations.",
        greeting: "Look through the brass lens!",
        genres: ["sci-fi"],
      })
    );
    expect(underAgeDraft?.age).toBe(24);
  });

  it("coerces unknown genres to fallback ['fantasy']", () => {
    expect(coerceGenres(["unknown", "invalid"])).toEqual(["fantasy"]);
    expect(coerceGenres(["Sci Fi", "ROMANCE"])).toEqual(["sci-fi", "romance"]);
  });
});

describe("scene presets", () => {
  it("contains Default and 7 tone presets", () => {
    expect(SCENE_PRESETS).toHaveLength(8);
    expect(getScenePresetById("default")?.instruction).toBeNull();
    expect(getScenePresetById("fantasy-adventure")?.instruction).toContain(
      "fantasy adventure"
    );
  });
});
