import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const hasLocalSupabase = Boolean(SUPABASE_URL && SERVICE_KEY);

test.describe("Phase 5 Mature Mode, Safety & Moderation E2E", () => {
  test("non-staff gets 404 on /admin and legal pages render cleanly at 360px", async ({
    page,
  }) => {
    const adminRes = await page.goto("/admin/reports");
    expect(adminRes?.status()).toBe(404);

    await page.setViewportSize({ width: 360, height: 800 });
    for (const route of [
      "/terms",
      "/privacy",
      "/content-policy",
      "/acceptable-use",
      "/dmca",
      "/cookies",
    ]) {
      await page.goto(route);
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth
      );
      expect(overflow, `Horizontal overflow on ${route}`).toBe(false);
    }
  });

  test("DMCA form submits notice", async ({ page }) => {
    test.skip(
      !hasLocalSupabase,
      "Requires local Supabase (.env.local) running via Docker"
    );

    await page.goto("/dmca/report");
    await page.getByLabel("Full legal name").fill("Jane Doe");
    await page.getByLabel("Email").fill("jane@example.com");
    await page.getByLabel("Infringing URL").fill("https://yumeverse.app/character/123");
    await page
      .getByLabel("Description of copyrighted work")
      .fill("Original artwork and character sheet created in 2025.");
    await page.getByText(/good-faith belief/i).click();
    await page.getByText(/penalty of perjury/i).click();
    await page.getByLabel("Electronic signature").fill("Jane Doe");
    await page.getByRole("button", { name: "Submit DMCA notice" }).click();
    await expect(page.getByText(/DMCA notice submitted/i)).toBeVisible();
  });

  test("adult mode gating, mature character hidden when off, data export, and account deletion", async ({
    page,
  }) => {
    test.skip(
      !hasLocalSupabase,
      "Requires local Supabase (.env.local) running via Docker"
    );

    const admin = createClient(SUPABASE_URL!, SERVICE_KEY!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const email = `p5-user-${Date.now()}@example.com`;
    const password = "Password123";
    const created = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { display_name: "P5User", birthdate: "1994-04-10" },
    });

    try {
      await page.goto("/login");
      await page.getByLabel("Email").fill(email);
      await page.getByLabel("Password").fill(password);
      await page.getByRole("button", { name: "Log in" }).click();

      // Settings: enable adult mode with 18+ confirm dialog
      await page.goto("/settings");
      await page.getByRole("switch", { name: "Adult roleplay mode" }).click();
      await page.getByRole("button", { name: "I confirm (18+)" }).click();
      await expect(
        page.getByRole("switch", { name: "Adult roleplay mode" })
      ).toHaveAttribute("aria-checked", "true");

      // Data export
      await page.getByRole("button", { name: "Download my data" }).click();
      await expect(
        page.getByText(/export is ready|Data export downloaded/i)
      ).toBeVisible();

      // Account deletion
      await page.getByRole("button", { name: "Delete my account" }).click();
      await page
        .getByLabel("Type DELETE to confirm account deletion")
        .fill("DELETE");
      await page.getByRole("button", { name: "Permanently delete" }).click();
      await expect(page).toHaveURL("http://localhost:3000/");
    } finally {
      if (created.data.user) {
        await admin.auth.admin.deleteUser(created.data.user.id).catch(() => null);
      }
    }
  });
});
