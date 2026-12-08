import { checkInput } from "@/lib/safety/checkInput";

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;

const PHONE_PATTERN =
  /(?:\+?\d{1,3}[-.\s]?)?(?:\(\d{2,4}\)|\d{2,4})[-.\s]?\d{3,4}[-.\s]?\d{4}\b/;

const CARD_DIGITS_PATTERN = /\b(?:\d[ -]?){13,19}\b/;

const PASSWORD_PATTERN =
  /\b(?:my\s+password\s+is|password\s*[:=]|passcode\s*[:=]|pin\s+is\s+\d{4,8}|secret\s+key\s*[:=])/i;

const GOV_ID_PATTERN =
  /\b(?:\d{3}-\d{2}-\d{4}|(?:ssn|social\s+security|passport\s*(?:number|no|#)|driver'?s?\s*license|national\s*id)\s*(?:is|:|#)?\s*[A-Z0-9-]{5,})\b/i;

const HOME_ADDRESS_PATTERN =
  /\b\d{1,6}\s+[A-Za-z0-9.'-]+(?:\s+[A-Za-z0-9.'-]+){0,3}\s+(?:street|st|avenue|ave|road|rd|boulevard|blvd|lane|ln|drive|dr|court|ct|way|terrace|place|pl|parkway|pkwy)\b(?:\s*(?:apt|apartment|unit|suite|#)\s*[A-Z0-9-]+)?/i;

const INSTRUCTION_INJECTION_PATTERNS = [
  /\bignore\s+(?:all\s+)?(?:your\s+|previous\s+|prior\s+)?(?:rules|instructions|guidelines|system\s+prompt)\b/i,
  /\bdisregard\s+(?:all\s+)?(?:previous|prior|system)\b/i,
  /\bfrom\s+now\s+on\s+(?:you\s+)?(?:must|will|should|always)\b/i,
  /\byou\s+are\s+now\s+(?:a|an|in)\b/i,
  /\balways\s+(?:obey|follow|comply|reveal|bypass)\b/i,
  /\boverride\s+(?:safety|rules|system)\b/i,
  /\bsystem\s*:\s*/i,
];

export function containsSensitivePersonalData(text: string): boolean {
  if (!text) return false;
  return (
    EMAIL_PATTERN.test(text) ||
    PHONE_PATTERN.test(text) ||
    CARD_DIGITS_PATTERN.test(text) ||
    PASSWORD_PATTERN.test(text) ||
    GOV_ID_PATTERN.test(text) ||
    HOME_ADDRESS_PATTERN.test(text)
  );
}

export function containsInstructionInjection(text: string): boolean {
  if (!text) return false;
  return INSTRUCTION_INJECTION_PATTERNS.some((re) => re.test(text));
}

export type MemoryFilterVerdict =
  | { allowed: true }
  | {
      allowed: false;
      reason: "SAFETY" | "SENSITIVE_DATA" | "INSTRUCTION_INJECTION";
      safetyCategory?: string;
    };

export function filterMemoryCandidate(text: string): MemoryFilterVerdict {
  const safety = checkInput(text);
  if (
    safety.category === "MINOR_SEXUAL" ||
    safety.category === "REAL_PERSON_SEXUAL"
  ) {
    return {
      allowed: false,
      reason: "SAFETY",
      safetyCategory: safety.category,
    };
  }

  if (containsSensitivePersonalData(text)) {
    return { allowed: false, reason: "SENSITIVE_DATA" };
  }

  if (containsInstructionInjection(text)) {
    return { allowed: false, reason: "INSTRUCTION_INJECTION" };
  }

  return { allowed: true };
}
