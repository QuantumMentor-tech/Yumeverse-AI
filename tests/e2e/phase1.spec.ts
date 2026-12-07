import { test, expect } from "@playwright/test";
import { execSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const INBUCKET_URL = "http://127.0.0.1:54324";

const hasLocalSupabase = Boolean(SUPABASE_URL && SERVICE_KEY);

test.describe("Phase 1 Foundation E2E", () => {
  test.beforeAll(() => {
    if (!hasLocalSupabase) return;
    execSync("pnpm db:reset", { stdio: "inherit" });
  });

  test("360px mobile viewport has no horizontal scroll and renders landing page", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/");

    await expect(
      page.getByRole("link", { name: "Yumeverse", exact: true })
    ).toBeVisible();

    const hasHorizontalScroll = await page.evaluate(() => {
      return (
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth
      );
    });
    expect(hasHorizontalScroll).toBe(false);

    await page.screenshot({
      path: "test-results/mobile-360px.png",
      fullPage: false,
    });
  });

  test("rejects under-18 signup with required message", async ({ page }) => {
    await page.goto("/signup");
    await page.getByLabel("Display name").fill("Young User");
    await page.getByLabel("Email").fill("young@example.com");
    await page.getByLabel("Password").fill("Password123");

    const underageYear = new Date().getUTCFullYear() - 16;
    await page
      .getByLabel("Birthdate (18+ required)")
      .fill(`${underageYear}-01-01`);
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(
      page.getByText("Yumeverse is for adults only (18+).")
    ).toBeVisible();
  });

  test("signup, Inbucket confirmation, login, search, filter, load more, and logout", async ({
    page,
  }) => {
    test.skip(
      !hasLocalSupabase,
      "Requires local Supabase (.env.local) running via Docker"
    );

    const email = `e2e-${Date.now()}@example.com`;
    const password = "Password123";

    await page.goto("/signup");
    await page.getByLabel("Display name").fill("E2E Tester");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByLabel("Birthdate (18+ required)").fill("1995-05-15");
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page.getByText(/Account created!/i)).toBeVisible();

    // Confirm email via local Inbucket API
    const mailboxRes = await page.request.get(
      `${INBUCKET_URL}/api/v1/mailbox/${encodeURIComponent(email.split("@")[0]!)}`
    );
    const messages = (await mailboxRes.json()) as { id: string }[];
    expect(messages.length).toBeGreaterThan(0);

    const msgRes = await page.request.get(
      `${INBUCKET_URL}/api/v1/mailbox/${encodeURIComponent(email.split("@")[0]!)}/${messages[0]!.id}`
    );
    const msgJson = (await msgRes.json()) as { body: { text: string } };
    const confirmMatch = /https?:\/\/[^\s)]+verify[^\s)]*/i.exec(
      msgJson.body.text
    );
    expect(confirmMatch).not.toBeNull();
    await page.goto(confirmMatch![0]);

    await expect(page.getByText("Welcome back, E2E Tester")).toBeVisible();

    // Search & filter
    await page.getByLabel("Filter characters by search").fill("Lyra");
    await expect(page.getByText("Lyra Vance")).toBeVisible();
    await page.getByLabel("Filter characters by search").fill("");

    await page.getByRole("button", { name: "Fantasy", exact: true }).click();
    await expect(page.getByText("Kaelen Thorne")).toBeVisible();
    await page.getByRole("button", { name: "Clear" }).click();

    // Load more pagination (12 seeded, pageSize 8 -> 4 more)
    const loadMoreBtn = page.getByRole("button", { name: "Load more" });
    await expect(loadMoreBtn).toBeVisible();
    await loadMoreBtn.click();

    // Logout
    await page.getByRole("button", { name: "Open user menu" }).click();
    await page.getByRole("button", { name: "Logout" }).click();
    await expect(page.getByRole("link", { name: "Log in" })).toBeVisible();
  });

  test("blocks app routes until birthdate is saved (Google OAuth /onboarding gate)", async ({
    page,
  }) => {
    test.skip(
      !hasLocalSupabase,
      "Requires local Supabase (.env.local) running via Docker"
    );

    const admin = createClient(SUPABASE_URL!, SERVICE_KEY!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const oauthEmail = `oauth-${Date.now()}@example.com`;
    const password = "Password123";

    const { data: created, error } = await admin.auth.admin.createUser({
      email: oauthEmail,
      password,
      email_confirm: true,
      user_metadata: { full_name: "OAuth User" },
    });
    expect(error).toBeNull();

    try {
      await page.goto("/login");
      await page.getByLabel("Email").fill(oauthEmail);
      await page.getByLabel("Password").fill(password);
      await page.getByRole("button", { name: "Log in" }).click();

      await expect(page).toHaveURL(/\/onboarding/);

      // Trying to visit / or /profile should redirect back to /onboarding
      await page.goto("/profile");
      await expect(page).toHaveURL(/\/onboarding/);

      // Complete onboarding with 18+ birthdate
      await page.getByLabel("Birthdate (18+ required)").fill("1994-03-10");
      await page.getByRole("button", { name: "Continue to Yumeverse" }).click();

      await expect(page).toHaveURL("http://localhost:3000/");
    } finally {
      if (created.user) {
        await admin.auth.admin.deleteUser(created.user.id);
      }
    }
  });
});
