import {
  evaluateSafetyRules,
  type SafetyCheckResult,
} from "@/lib/safety/rules";

export interface SafetyClassifierHook {
  classify(text: string): Promise<SafetyCheckResult>;
}

/**
 * Optional second-pass classifier stub.
 * Activated only when SAFETY_CLASSIFIER_ENABLED=true.
 * Replace this stub with your moderation API call when ready to configure.
 */
async function runOptionalSecondPassClassifier(
  _text: string
): Promise<SafetyCheckResult | null> {
  if (process.env.SAFETY_CLASSIFIER_ENABLED !== "true") {
    return null;
  }
  // Documented stub: configure external moderation provider here when enabled.
  return null;
}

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

  const secondary = await runOptionalSecondPassClassifier(text);
  if (secondary && !secondary.allowed) {
    return secondary;
  }

  return deterministic;
}
