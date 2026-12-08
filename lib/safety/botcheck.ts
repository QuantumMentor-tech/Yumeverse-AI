export interface BotCheckAdapter {
  verifyToken(token: string | undefined | null, ip?: string): Promise<boolean>;
}

/**
 * Bot-check adapter behind BOT_CHECK_PROVIDER.
 * Supports "none" (default) and a documented Turnstile stub.
 */
export const botCheckAdapter: BotCheckAdapter = {
  async verifyToken(token, ip) {
    const provider = (process.env.BOT_CHECK_PROVIDER ?? "none").trim();
    if (provider === "none" || !provider) {
      return true;
    }

    const secret = process.env.BOT_CHECK_SECRET;
    if (!secret || !token) {
      return false;
    }

    if (provider === "turnstile") {
      try {
        const res = await fetch(
          "https://challenges.cloudflare.com/turnstile/v0/siteverify",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              secret,
              response: token,
              remoteip: ip,
            }),
          }
        );
        if (!res.ok) return false;
        const json = (await res.json()) as { success?: boolean };
        return Boolean(json.success);
      } catch {
        return false;
      }
    }

    return false;
  },
};
