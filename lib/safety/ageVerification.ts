import crypto from "node:crypto";

export interface AgeVerificationAdapter {
  startVerification(userId: string): Promise<{ redirectUrl: string; sessionId: string }>;
  checkStatus(sessionId: string): Promise<{ verified: boolean }>;
  verifyWebhookSignature(rawBody: string, signature: string | null): boolean;
}

export function getAgeVerificationConfig() {
  const provider = (process.env.AGE_VERIFICATION_PROVIDER ?? "none").trim();
  const regions = (process.env.AGE_VERIFICATION_REGIONS ?? "")
    .split(",")
    .map((r) => r.trim().toUpperCase())
    .filter(Boolean);

  return { provider, regions };
}

export function requiresRegionalAgeVerification(
  countryHeader: string | null | undefined
): boolean {
  const { provider, regions } = getAgeVerificationConfig();
  if (provider === "none" || regions.length === 0) return false;
  if (!countryHeader) return false;
  return regions.includes(countryHeader.trim().toUpperCase());
}

/**
 * Documented stub adapter for third-party age verification.
 * Never store identity documents or biometric data; only store pass/fail, provider, timestamp.
 */
export const ageVerificationAdapter: AgeVerificationAdapter = {
  async startVerification(userId: string) {
    const { provider } = getAgeVerificationConfig();
    if (provider === "none") {
      throw new Error("Age verification provider is not configured.");
    }
    const sessionId = `av_${userId}_${Date.now()}`;
    return {
      sessionId,
      redirectUrl: `/settings?ageVerifySession=${encodeURIComponent(sessionId)}`,
    };
  },

  async checkStatus(_sessionId: string) {
    return { verified: false };
  },

  verifyWebhookSignature(rawBody: string, signature: string | null): boolean {
    const secret = process.env.AGE_VERIFICATION_WEBHOOK_SECRET;
    if (!secret || !signature) return false;
    const expected = crypto
      .createHmac("sha256", secret)
      .update(rawBody)
      .digest("hex");
    if (signature.length !== expected.length) return false;
    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expected)
    );
  },
};
