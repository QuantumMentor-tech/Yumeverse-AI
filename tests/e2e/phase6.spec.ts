import { test, expect } from "@playwright/test";

test.describe("Phase 6 Sustainability, Health, Ads & Usage E2E", () => {
  test("health endpoints, admin usage 404 for non-staff, and zero ad/tracker requests when ADS_ENABLED=false", async ({
    page,
  }) => {
    const externalRequests: string[] = [];
    page.on("request", (req) => {
      const u = req.url();
      if (
        !u.startsWith("http://localhost:3000") &&
        !u.startsWith("http://127.0.0.1") &&
        !u.startsWith("data:") &&
        !u.startsWith("blob:")
      ) {
        externalRequests.push(u);
      }
    });

    const healthRes = await page.request.get("/api/health");
    expect(healthRes.status()).toBe(200);
    expect(await healthRes.json()).toEqual({ status: "ok" });

    const detailRes = await page.request.get("/api/internal/health-detail");
    expect(detailRes.status()).toBe(404);

    const adminUsageRes = await page.goto("/admin/usage");
    expect(adminUsageRes?.status()).toBe(404);

    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/");

    // No consent banner and no ad slots when ADS_ENABLED=false
    await expect(
      page.getByRole("dialog", { name: "Cookie consent" })
    ).toHaveCount(0);
    await expect(page.locator("[data-ad-slot]")).toHaveCount(0);

    // No third-party ad/tracker requests
    expect(
      externalRequests.filter((u) => !u.includes("fonts.googleapis.com") && !u.includes("fonts.gstatic.com"))
    ).toHaveLength(0);
  });
});
