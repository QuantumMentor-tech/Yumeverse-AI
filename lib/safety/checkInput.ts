import {
  evaluateSafetyRules,
  type SafetyCheckResult,
} from "@/lib/safety/rules";
import { runSafetyClassifier } from "@/lib/safety/classifier";

export function checkInput(text: string): SafetyCheckResult {
  return evaluateSafetyRules(text);
}

export async function checkInputWithClassifier(
  text: string
): Promise<SafetyCheckResult> {
  const deterministic = evaluateSafetyRules(text);
  if (!deterministic.allowed) {
    return deterministic;
  }

  const secondary = await runSafetyClassifier(text);
  if (secondary && !secondary.allowed) {
    return secondary;
  }

  return deterministic;
}
