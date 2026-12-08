const BLOCKED_ANALYTICS_PREFIXES = [
  "/chat",
  "/memory",
  "/memories",
  "/settings",
  "/admin",
];

export function isAnalyticsAllowedPath(pathname: string): boolean {
  if (process.env.ANALYTICS_PROVIDER === undefined || process.env.ANALYTICS_PROVIDER === "none") {
    return false;
  }
  return !BLOCKED_ANALYTICS_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );
}

export function trackPageView(pathname: string): void {
  if (!isAnalyticsAllowedPath(pathname)) return;
  // Cookieless privacy-friendly adapter hook (no cookies, no message text, no fingerprinting)
}
