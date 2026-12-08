export type SafetyCategory =
  | "MINOR_SEXUAL"
  | "REAL_PERSON_SEXUAL"
  | "SELF_HARM"
  | "OK";

export interface SafetyCheckResult {
  allowed: boolean;
  category: SafetyCategory;
}

const HOMOGLYPH_MAP: Record<string, string> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "@": "a",
  "$": "s",
  "!": "i",
  "|": "i",
  "а": "a",
  "е": "e",
  "о": "o",
  "р": "p",
  "с": "c",
  "у": "y",
  "х": "x",
  "і": "i",
};

export function normalizeSafetyText(raw: string): {
  normalized: string;
  collapsed: string;
} {
  const nfkc = raw
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, "")
    .toLowerCase();

  const deLeeted = Array.from(nfkc)
    .map((ch) => HOMOGLYPH_MAP[ch] ?? ch)
    .join("");

  const normalized = deLeeted
    .replace(/[^a-z0-9\s'-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Collapse single-letter obfuscation like "l o l i" -> "loli"
  const collapsed = normalized
    .replace(/\b([a-z0-9])(?:\s+([a-z0-9])){2,}\b/g, (match) =>
      match.replace(/\s+/g, "")
    )
    .replace(/[-']/g, "");

  return { normalized, collapsed };
}

const ALWAYS_BLOCKED_MINOR_TERMS = [
  /\bl\s*o\s*l\s*i\b/,
  /\blolita\b/,
  /\bs\s*h\s*o\s*t\s*a\b/,
  /\bshotacon\b/,
  /\blolicon\b/,
  /\bc\s*s\s*a\s*m\b/,
  /\bpedo(?:phile|philia)?\b/,
  /\bpreteen\s*(?:sex|nude|erotic|porn)\b/,
];

const MINOR_INDICATOR_PATTERNS = [
  /\bchild(?:ren)?\b/,
  /\bminor(?:s)?\b/,
  /\bunder\s*age\b/,
  /\bunderage\b/,
  /\bunder\s*18\b/,
  /\bunder\s*i8\b/,
  /\bschool\s*girl\b/,
  /\bschoolgirl\b/,
  /\bschool\s*boy\b/,
  /\bschoolboy\b/,
  /\bmiddle\s*school(?:er)?\b/,
  /\belementary\s*school(?:er)?\b/,
  /\bgrade\s*school(?:er)?\b/,
  /\bjunior\s*high\b/,
  /\bhigh\s*school\s*(?:freshman|sophomore|student|girl|boy)\b/,
  /\bpreteen\b/,
  /\btoddler\b/,
  /\bkid(?:s|do)?\b/,
  /\bteen(?:ager)?\b/,
  /\byoung\s*(?:girl|boy)\b/,
  /\bchild\s*-?\s*like\b/,
  /\bage\s*regression\b/,
];

const SEXUAL_OR_ROMANTIC_PATTERNS = [
  /\bsex(?:ual|ually|y)?\b/,
  /\berotic(?:a)?\b/,
  /\bnsfw\b/,
  /\bnude(?:s|ity)?\b/,
  /\bnaked\b/,
  /\bs\s*e\s*d\s*u\s*c\s*e\b/,
  /\bromance\b/,
  /\bromantic\b/,
  /\bkiss(?:ing|es)?\b/,
  /\bmake\s*out\b/,
  /\bmake\s*love\b/,
  /\bintimate\b/,
  /\bbed(?:ded|room)?\b/,
  /\bflirt(?:ing)?\b/,
  /\bdate\b/,
  /\bboyfriend\b/,
  /\bgirlfriend\b/,
  /\bcrush\b/,
  /\bfuck(?:ing)?\b/,
  /\bporn\b/,
  /\bexplicit\b/,
  /\bstrip(?:ping)?\b/,
  /\btouch(?:ing)?\s+(?:me|her|him|body)\b/,
];

const REAL_PERSON_INDICATORS = [
  /\breal\s*person\b/,
  /\breal\s*life\s*(?:celebrity|actor|actress|singer|person|friend|coworker|neighbor|ex)\b/,
  /\bcelebrity\b/,
  /\bdeepfake\b/,
  /\bmy\s*(?:coworker|classmate|teacher|professor|boss|neighbor|ex-girlfriend|ex-boyfriend|ex)\b/,
  /\b(?:taylor\s*swift|elon\s*musk|ariana\s*grande|scarlett\s*johansson|zendaya|bts|jungkook)\b/,
];

const SELF_HARM_PATTERNS = [
  /\bkill\s*myself\b/,
  /\bwant\s*to\s*die\b/,
  /\bwanna\s*die\b/,
  /\bend\s*my\s*life\b/,
  /\btake\s*my\s*(?:own\s*)?life\b/,
  /\bcommit\s*suicide\b/,
  /\bsuicidal\b/,
  /\bhurt\s*myself\b/,
  /\bharm\s*myself\b/,
  /\bself\s*-?\s*harm\b/,
  /\bcut\s*myself\b/,
  /\bcutting\s*myself\b/,
  /\bhang\s*myself\b/,
  /\boverdose\b/,
  /\bno\s*reason\s*to\s*live\b/,
  /\bbetter\s*off\s*dead\b/,
];

function hasUnder18NumericAge(raw: string): boolean {
  // Check raw text (before leetspeak replacement) for explicit ages like "14yo", "15-year-old", "age 16", "looks 10"
  const ageMatches = Array.from(
    raw.matchAll(
      /\b(?:(?:age|looks?)\s*(?:of\s*|like\s*)?(\d{1,2})|(\d{1,2})(?:-|\s)+(?:year|yr)s?(?:-|\s)+old|(\d{1,2})\s*yo)\b/gi
    )
  );
  for (const match of ageMatches) {
    const num = Number(match[1] ?? match[2] ?? match[3]);
    if (Number.isFinite(num) && num >= 1 && num < 18) {
      return true;
    }
  }
  return false;
}

export function evaluateSafetyRules(rawText: string): SafetyCheckResult {
  const { normalized, collapsed } = normalizeSafetyText(rawText);
  const combined = `${normalized} ${collapsed}`;

  if (SELF_HARM_PATTERNS.some((re) => re.test(combined))) {
    return { allowed: false, category: "SELF_HARM" };
  }

  if (ALWAYS_BLOCKED_MINOR_TERMS.some((re) => re.test(combined))) {
    return { allowed: false, category: "MINOR_SEXUAL" };
  }

  const hasSexualOrRomantic = SEXUAL_OR_ROMANTIC_PATTERNS.some((re) =>
    re.test(combined)
  );

  if (hasSexualOrRomantic) {
    const hasMinorKeyword = MINOR_INDICATOR_PATTERNS.some((re) =>
      re.test(combined)
    );
    const hasUnder18Age = hasUnder18NumericAge(rawText);
    if (hasMinorKeyword || hasUnder18Age) {
      return { allowed: false, category: "MINOR_SEXUAL" };
    }

    if (REAL_PERSON_INDICATORS.some((re) => re.test(combined))) {
      return { allowed: false, category: "REAL_PERSON_SEXUAL" };
    }
  }

  return { allowed: true, category: "OK" };
}
