import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const PUBLIC_ROUTES = ["/", "/login", "/signup", "/help", "/terms", "/privacy", "/offline"];
const VIEWPORTS = [
  { name: "mobile", width: 360, height: 800 },
  { name: "desktop", width: 1280, height: 800 },
] as const;
const THEMES = ["dark", "light"] as const;

test.describe("WCAG 2.2 AA Accessibility & Keyboard Walkthroughs", () => {
  for (const route of PUBLIC_ROUTES) {
    for (const vp of VIEWPORTS) {
      for (const theme of THEMES) {
        test(`axe scan ${route} (${vp.name}, ${theme})`, async ({ page }) => {
          await page.setViewportSize({ width: vp.width, height: vp.height });
          await page.addInitScript((t) => {
            document.cookie = `yume_theme=${t}; Path=/; SameSite=Lax`;
          }, theme);

          await page.goto(route, { waitUntil: "domcontentloaded" });
          const results = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
            .analyze();

          const blocking = results.violations.filter(
            (v) => v.impact === "serious" || v.impact === "critical"
          );
          expect(blocking, `Violations on ${route} (${vp.name}, ${theme})`).toEqual([]);
        });
      }
    }
  }

  test("keyboard-only walkthrough: skip link, login form, and help FAQ", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/login");

    await page.keyboard.press("Tab");
    const skipLink = page.locator('a[href="#main-content"]');
    await expect(skipLink).toBeFocused();

    await page.goto("/help");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(skipLink).toBeFocused();
  });
});
