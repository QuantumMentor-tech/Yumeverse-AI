"use client";

import * as React from "react";
import Link from "next/link";
import { Download, HelpCircle, LogOut, Monitor, Moon, Settings, Sparkles, Sun, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useThemeCycle } from "@/components/features/theme-toggle";
import { clearPwaCachesOnLogout } from "@/components/features/pwa-registrar";

export interface NavUser {
  id: string;
  email?: string;
  displayName: string;
}

export function UserMenu({ user }: { user: NavUser }) {
  const initial = user.displayName.charAt(0).toUpperCase() || "Y";
  const { theme, cycleTheme } = useThemeCycle();
  const [canInstall, setCanInstall] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.__yumeInstallPrompt) setCanInstall(true);
    const onAvail = () => setCanInstall(true);
    window.addEventListener("yume:install-available", onAvail);
    return () => window.removeEventListener("yume:install-available", onAvail);
  }, []);

  async function handleInstall() {
    const prompt = window.__yumeInstallPrompt;
    if (!prompt) return;
    await prompt.prompt();
    window.__yumeInstallPrompt = null;
    setCanInstall(false);
  }
  const ThemeIcon = theme === "light" ? Sun : theme === "dark" ? Moon : Monitor;
  const themeLabel =
    theme === "light" ? "Light" : theme === "dark" ? "Dark" : "System";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="secondary"
          size="sm"
          className="gap-2 rounded-chip pl-1.5 pr-3"
          aria-label="Open user menu"
        >
          <span
            aria-hidden="true"
            className="flex h-6 w-6 items-center justify-center rounded-chip bg-brand-gradient text-xs font-semibold text-foreground"
          >
            {initial}
          </span>
          <span className="max-w-[7rem] truncate text-sm">
            {user.displayName}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <Link href="/my-characters" className="flex w-full items-center gap-2">
            <Sparkles
              className="h-4 w-4 text-muted-foreground"
              aria-hidden="true"
            />
            <span>My Characters</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/profile" className="flex w-full items-center gap-2">
            <User className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <span>Profile</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/settings" className="flex w-full items-center gap-2">
            <Settings
              className="h-4 w-4 text-muted-foreground"
              aria-hidden="true"
            />
            <span>Settings</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/help" className="flex w-full items-center gap-2">
            <HelpCircle
              className="h-4 w-4 text-muted-foreground"
              aria-hidden="true"
            />
            <span>Help &amp; FAQ</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={(e) => {
            e.preventDefault();
            cycleTheme();
          }}
          className="flex cursor-pointer items-center justify-between gap-2"
        >
          <span className="flex items-center gap-2">
            <ThemeIcon
              className="h-4 w-4 text-muted-foreground"
              aria-hidden="true"
            />
            <span>Theme</span>
          </span>
          <span className="text-xs text-muted-foreground">{themeLabel}</span>
        </DropdownMenuItem>
        {canInstall && (
          <DropdownMenuItem
            onSelect={(e) => {
              e.preventDefault();
              void handleInstall();
            }}
            className="flex cursor-pointer items-center gap-2"
          >
            <Download
              className="h-4 w-4 text-muted-foreground"
              aria-hidden="true"
            />
            <span>Install app</span>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <form
            action="/logout"
            method="post"
            className="w-full"
            onSubmit={() => {
              void clearPwaCachesOnLogout();
            }}
          >
            <button
              type="submit"
              className="flex w-full items-center gap-2 text-left text-danger focus:outline-none"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </form>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
