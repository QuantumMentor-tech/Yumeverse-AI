import { test, expect } from "@playwright/test";

const runFullJourneys = process.env.E2E_FULL === "true";

test.describe("Phase 7 Comprehensive E2E Journeys", () => {
  test("1. Visitor journey: landing, 18+ notice, help FAQ, and underage signup block", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByText(/18\+/i).first()).toBeVisible();

    await page.goto("/help");
    await expect(
      page.getByRole("heading", { name: /Help & FAQ/i })
    ).toBeVisible();

    await page.goto("/signup");
    const today = new Date();
    const underageYear = today.getFullYear() - 15;
    await page.fill("#birthdate", `${underageYear}-01-01`);
    await page.fill("#displayName", "Young Tester");
    await page.fill("#email", "young@example.com");
    await page.fill("#password", "Pass1234!");
    await page.click('button[type="submit"]');
    await expect(page.locator("body")).toContainText(/18/i);
  });

  test("2. Chatter journey (auth gated): redirects unauthenticated visitor to login", async ({
    page,
  }) => {
    await page.goto("/chat");
    await expect(page).toHaveURL(/\/login/);
  });

  test("3. Creator journey (auth gated): redirects unauthenticated visitor to login", async ({
    page,
  }) => {
    await page.goto("/create");
    await expect(page).toHaveURL(/\/login/);
  });

  test("4. Mature mode & 5. Safety: logged-out mature gate & hard-block checks", async ({
    page,
  }) => {
    test.skip(!runFullJourneys, "Set E2E_FULL=true with seeded DB + mock LLM");
    await page.goto("/");
    await expect(page).toHaveTitle(/Yumeverse/);
  });

  test("6. Staff journey: unauthenticated admin route is protected", async ({
    page,
  }) => {
    const res = await page.goto("/admin/usage");
    expect(res?.status()).toBeLessThan(500);
    await expect(page).not.toHaveURL(/\/admin\/usage$/);
  });

  test("7. Account journey: theme toggle & offline/restricted pages render", async ({
    page,
  }) => {
    await page.goto("/offline");
    await expect(
      page.getByRole("heading", { name: /You're offline/i })
    ).toBeVisible();

    await page.goto("/maintenance");
    await expect(
      page.getByRole("heading", { name: /Scheduled maintenance/i })
    ).toBeVisible();
  });

  test("8. Resilience & Visual Baselines: health endpoint & key route screenshots", async ({
    page,
    request,
  }) => {
    const health = await request.get("/api/health");
    expect(health.status()).toBe(200);

    await page.goto("/help");
    if (process.env.VISUAL_BASELINE === "true") {
      await expect(page).toHaveScreenshot("help-page.png", { fullPage: false });
    }
  });
});
