import { DISPOSABLE_EMAIL_DOMAINS } from "@/lib/safety/disposable-domains";

const DOT_INSENSITIVE_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
]);

const PLUS_TAG_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "proton.me",
  "protonmail.com",
  "icloud.com",
  "yahoo.com",
]);

export function normalizeEmailForAbuseCheck(email: string): string {
  const trimmed = email.trim().toLowerCase();
  const atIdx = trimmed.lastIndexOf("@");
  if (atIdx <= 0) return trimmed;

  let local = trimmed.slice(0, atIdx);
  let domain = trimmed.slice(atIdx + 1);
  if (domain === "googlemail.com") domain = "gmail.com";

  if (PLUS_TAG_DOMAINS.has(domain)) {
    const plusIdx = local.indexOf("+");
    if (plusIdx !== -1) {
      local = local.slice(0, plusIdx);
    }
  }

  if (DOT_INSENSITIVE_DOMAINS.has(domain)) {
    local = local.replace(/\./g, "");
  }

  return `${local}@${domain}`;
}

export function isDisposableEmail(email: string): boolean {
  const atIdx = email.trim().toLowerCase().lastIndexOf("@");
  if (atIdx <= 0) return false;
  const domain = email.trim().toLowerCase().slice(atIdx + 1);
  return DISPOSABLE_EMAIL_DOMAINS.has(domain);
}
