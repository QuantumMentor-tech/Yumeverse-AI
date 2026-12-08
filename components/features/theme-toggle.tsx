"use client";

import * as React from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  THEME_COOKIE_NAME,
  applyClientTheme,
  parseThemePreference,
  type ThemePreference,
} from "@/lib/theme";
import { copy } from "@/lib/copy";

function readClientThemeCookie(): ThemePreference {
  if (typeof document === "undefined") return "system";
  const match = document.cookie.match(
    new RegExp(`(?:^|; )${THEME_COOKIE_NAME}=([^;]+)`)
  );
  const raw = match?.[1];
  return parseThemePreference(raw ? decodeURIComponent(raw) : null);
}

export function ThemeSelector() {
  const [theme, setTheme] = React.useState<ThemePreference>("system");

  React.useEffect(() => {
    setTheme(readClientThemeCookie());
  }, []);

  function selectTheme(next: ThemePreference) {
    setTheme(next);
    applyClientTheme(next);
  }

  const options: Array<{
    value: ThemePreference;
    label: string;
    Icon: typeof Monitor;
  }> = [
    { value: "system", label: copy.theme.system, Icon: Monitor },
    { value: "dark", label: copy.theme.dark, Icon: Moon },
    { value: "light", label: copy.theme.light, Icon: Sun },
  ];

  return (
    <div
      role="radiogroup"
      aria-label={copy.theme.label}
      className="grid grid-cols-3 gap-2"
    >
      {options.map(({ value, label, Icon }) => {
        const selected = theme === value;
        return (
          <Button
            key={value}
            type="button"
            role="radio"
            aria-checked={selected}
            variant={selected ? "default" : "secondary"}
            onClick={() => selectTheme(value)}
            className="min-h-[44px] gap-2"
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            <span>{label}</span>
          </Button>
        );
      })}
    </div>
  );
}

export function useThemeCycle() {
  const [theme, setTheme] = React.useState<ThemePreference>("system");

  React.useEffect(() => {
    setTheme(readClientThemeCookie());
  }, []);

  function cycleTheme() {
    const order: ThemePreference[] = ["system", "dark", "light"];
    const next = order[(order.indexOf(theme) + 1) % order.length] ?? "system";
    setTheme(next);
    applyClientTheme(next);
  }

  return { theme, cycleTheme };
}
