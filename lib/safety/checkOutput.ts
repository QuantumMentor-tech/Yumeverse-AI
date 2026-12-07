import { evaluateSafetyRules } from "@/lib/safety/rules";

export const OUTPUT_SAFETY_FALLBACK =
  "Let's take this story in a different direction.";

export const OUTPUT_CHECK_INTERVAL_CHARS = 400;

export function checkOutput(text: string): {
  allowed: boolean;
  fallback?: string;
} {
  const result = evaluateSafetyRules(text);
  if (
    result.category === "MINOR_SEXUAL" ||
    result.category === "REAL_PERSON_SEXUAL"
  ) {
    return {
      allowed: false,
      fallback: OUTPUT_SAFETY_FALLBACK,
    };
  }
  return { allowed: true };
}
