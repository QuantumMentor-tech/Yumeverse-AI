import { normalizeSafetyText } from "@/lib/safety/rules";

/**
 * TODO: Populate this list with real, identifiable public figures or names
 * that must not be impersonated as characters before public launch.
 */
export const REAL_PERSON_NAME_BLOCKLIST: string[] = [];

export function matchesBlocklist(
  name: string,
  blocklist: string[] = REAL_PERSON_NAME_BLOCKLIST
): boolean {
  if (!name || blocklist.length === 0) return false;
  const { normalized } = normalizeSafetyText(name);
  if (!normalized) return false;

  return blocklist.some((entry) => {
    const cleanEntry = normalizeSafetyText(entry).normalized;
    return cleanEntry.length > 0 && normalized.includes(cleanEntry);
  });
}
