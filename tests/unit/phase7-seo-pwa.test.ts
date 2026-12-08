import { afterEach, describe, expect, it } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { isAnalyticsAllowedPath } from "@/lib/analytics";

describe("Phase 7 SEO, SITE_NOINDEX, and analytics guard", () => {
  const originalNoindex = process.env.SITE_NOINDEX;
  const originalAnalytics = process.env.ANALYTICS_PROVIDER;

  afterEach(() => {
    process.env.SITE_NOINDEX = originalNoindex;
    process.env.ANALYTICS_PROVIDER = originalAnalytics;
  });

  it("blocks crawling and returns empty sitemap when SITE_NOINDEX=true", async () => {
    process.env.SITE_NOINDEX = "true";
    const r = robots();
    expect(r.rules).toEqual([{ userAgent: "*", disallow: "/" }]);
    const sm = await sitemap();
    expect(sm).toEqual([]);
  });

  it("allows public general routes and disallows private/admin routes when SITE_NOINDEX=false", () => {
    process.env.SITE_NOINDEX = "false";
    const r = robots();
    const rules = Array.isArray(r.rules) ? r.rules[0] : r.rules;
    expect(rules?.disallow).toContain("/admin");
    expect(rules?.disallow).toContain("/chat");
    expect(rules?.disallow).toContain("/settings");
    expect(rules?.allow).toContain("/character/");
  });

  it("never enables analytics on chat, memory, settings, or admin routes", () => {
    process.env.ANALYTICS_PROVIDER = "plausible";
    expect(isAnalyticsAllowedPath("/")).toBe(true);
    expect(isAnalyticsAllowedPath("/chat/123")).toBe(false);
    expect(isAnalyticsAllowedPath("/memories")).toBe(false);
    expect(isAnalyticsAllowedPath("/settings")).toBe(false);
    expect(isAnalyticsAllowedPath("/admin/usage")).toBe(false);

    process.env.ANALYTICS_PROVIDER = "none";
    expect(isAnalyticsAllowedPath("/")).toBe(false);
  });
});
