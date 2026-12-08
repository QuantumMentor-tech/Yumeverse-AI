export const THEME_COOKIE_NAME = "yume_theme";
export type ThemePreference = "system" | "dark" | "light";

export function parseThemePreference(value?: string | null): ThemePreference {
  if (value === "light" || value === "dark" || value === "system") {
    return value;
  }
  return "system";
}

export function getThemeHtmlClass(pref: ThemePreference): string {
  if (pref === "light") return "light";
  if (pref === "dark") return "dark";
  return "theme-system";
}

export function applyClientTheme(pref: ThemePreference): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.remove("light", "dark", "theme-system");
  root.classList.add(getThemeHtmlClass(pref));
  document.cookie = `${THEME_COOKIE_NAME}=${pref}; Path=/; Max-Age=31536000; SameSite=Lax`;
}
