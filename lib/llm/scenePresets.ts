export interface ScenePreset {
  id: string;
  label: string;
  instruction: string | null;
}

export const SCENE_PRESETS: readonly ScenePreset[] = [
  {
    id: "default",
    label: "Default",
    instruction: null,
  },
  {
    id: "slow-burn-romance",
    label: "Slow-burn romance",
    instruction:
      "Shift the pacing to a tender, slow-burn romance. Focus on lingering glances, subtle tension, emotional vulnerability, and unhurried dialogue.",
  },
  {
    id: "fantasy-adventure",
    label: "Fantasy adventure",
    instruction:
      "Frame the scene as an epic fantasy adventure. Emphasize atmospheric worldbuilding, ancient magic, danger on the road, and bold choices.",
  },
  {
    id: "slice-of-life",
    label: "Slice of life",
    instruction:
      "Set a grounded, cozy slice-of-life tone. Focus on everyday rituals, small comforting details, warm conversation, and relaxed pacing.",
  },
  {
    id: "comedy",
    label: "Comedy",
    instruction:
      "Lean into sharp comedic timing, playful misunderstandings, witty banter, and lighthearted absurdity while staying true to character.",
  },
  {
    id: "mystery",
    label: "Mystery",
    instruction:
      "Heighten suspense and intrigue. Drop subtle clues, guarded motives, and unanswered questions that invite investigation.",
  },
  {
    id: "dark-drama",
    label: "Dark drama",
    instruction:
      "Adopt a moody, high-stakes dramatic tone. Explore moral ambiguity, heavy consequences, and raw emotional conflict.",
  },
  {
    id: "sci-fi",
    label: "Sci-fi",
    instruction:
      "Emphasize futuristic technology, orbital or cybernetic atmosphere, and speculative tension in both setting and dialogue.",
  },
] as const;

export function getScenePresetById(id: string): ScenePreset | undefined {
  return SCENE_PRESETS.find((preset) => preset.id === id);
}
