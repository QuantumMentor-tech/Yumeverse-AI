"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Menu, Plus, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { UserMenu, type NavUser } from "@/components/features/user-menu";

interface HeaderProps {
  user: NavUser | null;
  initialSearch?: string;
}

export function Header({ user, initialSearch = "" }: HeaderProps) {
  const router = useRouter();
  const [searchValue, setSearchValue] = React.useState(initialSearch);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  function handleSearchSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = searchValue.trim();
    if (trimmed) {
      router.push(`/?q=${encodeURIComponent(trimmed)}#browse`);
    } else {
      router.push("/#browse");
    }
    setMobileMenuOpen(false);
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="font-heading text-xl font-bold tracking-tight gradient-text rounded-md px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Yumeverse
          </Link>
        </div>

        <form
          onSubmit={handleSearchSubmit}
          role="search"
          aria-label="Search characters"
          className="hidden flex-1 max-w-md md:flex"
        >
          <div className="relative w-full">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              placeholder="Search characters..."
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              className="pl-9 rounded-chip bg-surface"
              aria-label="Search characters"
            />
          </div>
        </form>

        <div className="hidden items-center gap-3 md:flex">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <span tabIndex={0} className="inline-flex">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled
                    aria-disabled="true"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Create
                  </Button>
                </span>
              </TooltipTrigger>
              <TooltipContent>Coming soon</TooltipContent>
            </Tooltip>
          </TooltipProvider>

          {user ? (
            <UserMenu user={user} />
          ) : (
            <div className="flex items-center gap-2">
              <Button asChild variant="ghost" size="sm">
                <Link href="/login">Log in</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/signup">Sign up</Link>
              </Button>
            </div>
          )}
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="md:hidden"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-collapsible-header"
          aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
        >
          {mobileMenuOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </Button>
      </div>

      {mobileMenuOpen && (
        <div
          id="mobile-collapsible-header"
          className="border-t border-border bg-surface px-4 py-3 md:hidden"
        >
          <form
            onSubmit={handleSearchSubmit}
            role="search"
            aria-label="Mobile character search"
            className="mb-3"
          >
            <div className="relative w-full">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                placeholder="Search characters..."
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                className="pl-9 rounded-chip"
                aria-label="Search characters"
              />
            </div>
          </form>

          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled
              title="Coming soon"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create (Coming soon)
            </Button>

            {user ? (
              <UserMenu user={user} />
            ) : (
              <div className="flex items-center gap-2">
                <Button asChild variant="ghost" size="sm">
                  <Link href="/login">Log in</Link>
                </Button>
                <Button asChild size="sm">
                  <Link href="/signup">Sign up</Link>
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
