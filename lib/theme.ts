export const THEME_COOKIE_NAME = "yume_theme";
export type ThemePreference = "system" | "dark" | "light";

export const DARK_THEME_TOKENS = {
  bg: "#0b0b12",
  text: "#f2f2fa",
  textMuted: "#9a9ab5",
  primary: "#8b5cf6",
  accent: "#f472b6",
  onPrimary: "#ffffff",
} as const;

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
