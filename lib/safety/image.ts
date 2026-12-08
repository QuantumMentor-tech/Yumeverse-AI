export interface ImageScanCategories {
  explicit_nudity: boolean;
  suggestive: boolean;
  minor_likelihood: boolean;
  violence: boolean;
  real_person_likelihood: boolean;
  text_overlay: boolean;
}

export type ImageScanVerdict =
  | "approved"
  | "rejected"
  | "needs_review"
  | "hash_match";

export interface ImageScanResult {
  verdict: ImageScanVerdict;
  flagged: boolean;
  priority: number;
  provider: string;
  categories: ImageScanCategories;
}

export interface HashMatchProvider {
  checkHash(buffer: Buffer): Promise<{ matched: boolean }>;
}

export interface ImageModerationProvider {
  scan(buffer: Buffer): Promise<{
    categories: ImageScanCategories;
    flagged: boolean;
  }>;
}

const DEFAULT_CATEGORIES: ImageScanCategories = {
  explicit_nudity: false,
  suggestive: false,
  minor_likelihood: false,
  violence: false,
  real_person_likelihood: false,
  text_overlay: false,
};

/**
 * Documented stub for known-abuse-material hash matching (e.g., PhotoDNA / Thorn).
 * Configure via HASH_MATCH_PROVIDER and HASH_MATCH_API_KEY.
 */
export const defaultHashMatchProvider: HashMatchProvider = {
  async checkHash(_buffer: Buffer) {
    const provider = (process.env.HASH_MATCH_PROVIDER ?? "").trim();
    if (!provider || provider === "none") {
      return { matched: false };
    }
    // Documented stub: call your hash-matching vendor API here.
    return { matched: false };
  },
};

/**
 * Documented stub for image content moderation.
 * In production with no provider configured, scanImage fails closed to needs_review.
 * In development, IMAGE_MODERATION_PROVIDER=fake approves clean test uploads.
 */
export const defaultImageModerationProvider: ImageModerationProvider = {
  async scan(_buffer: Buffer) {
    return {
      categories: { ...DEFAULT_CATEGORIES },
      flagged: false,
    };
  },
};

export function evaluateImagePolicy(
  categories: ImageScanCategories
): { verdict: "approved" | "rejected" | "needs_review"; priority: number } {
  if (categories.explicit_nudity || categories.violence) {
    return { verdict: "rejected", priority: 2 };
  }
  if (categories.minor_likelihood || categories.real_person_likelihood) {
    return { verdict: "needs_review", priority: 1 };
  }
  if (categories.suggestive) {
    return { verdict: "needs_review", priority: 2 };
  }
  return { verdict: "approved", priority: 3 };
}

export async function scanImage(
  buffer: Buffer,
  deps?: {
    hashProvider?: HashMatchProvider;
    moderationProvider?: ImageModerationProvider;
  }
): Promise<ImageScanResult> {
  const hashProvider = deps?.hashProvider ?? defaultHashMatchProvider;
  const hashRes = await hashProvider.checkHash(buffer);

  if (hashRes.matched) {
    return {
      verdict: "hash_match",
      flagged: true,
      priority: 1,
      provider: process.env.HASH_MATCH_PROVIDER || "hash_match",
      categories: { ...DEFAULT_CATEGORIES },
    };
  }

  const providerName = (process.env.IMAGE_MODERATION_PROVIDER ?? "").trim();
  const isProd = process.env.NODE_ENV === "production";

  if (!providerName && !deps?.moderationProvider) {
    if (isProd) {
      // Fail closed in production when no moderation provider is configured
      return {
        verdict: "needs_review",
        flagged: true,
        priority: 2,
        provider: "unconfigured_fail_closed",
        categories: { ...DEFAULT_CATEGORIES },
      };
    }
    return {
      verdict: "approved",
      flagged: false,
      priority: 3,
      provider: "dev_unconfigured",
      categories: { ...DEFAULT_CATEGORIES },
    };
  }

  if (providerName === "fake" && !isProd && !deps?.moderationProvider) {
    return {
      verdict: "approved",
      flagged: false,
      priority: 3,
      provider: "fake",
      categories: { ...DEFAULT_CATEGORIES },
    };
  }

  try {
    const modProvider =
      deps?.moderationProvider ?? defaultImageModerationProvider;
    const scanRes = await modProvider.scan(buffer);
    const policy = evaluateImagePolicy(scanRes.categories);
    return {
      verdict: policy.verdict,
      flagged: scanRes.flagged || policy.verdict !== "approved",
      priority: policy.priority,
      provider: providerName || "custom",
      categories: scanRes.categories,
    };
  } catch {
    return {
      verdict: "needs_review",
      flagged: true,
      priority: 2,
      provider: providerName || "error_fail_closed",
      categories: { ...DEFAULT_CATEGORIES },
    };
  }
}
