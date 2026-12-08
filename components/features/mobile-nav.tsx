"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, PlusCircle, Search, User } from "lucide-react";
import { cn } from "@/lib/utils";

export function MobileNav({ isAuthenticated }: { isAuthenticated: boolean }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-surface/95 backdrop-blur md:hidden"
    >
      <ul className="grid grid-cols-4 h-16">
        <li>
          <Link
            href="/"
            className={cn(
              "flex h-full flex-col items-center justify-center gap-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              pathname === "/"
                ? "text-primary font-medium"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Home className="h-5 w-5" aria-hidden="true" />
            <span>Home</span>
          </Link>
        </li>
        <li>
          <Link
            href="/#browse"
            className="flex h-full flex-col items-center justify-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Search className="h-5 w-5" aria-hidden="true" />
            <span>Search</span>
          </Link>
        </li>
        <li>
          <Link
            href="/create"
            className={cn(
              "flex h-full flex-col items-center justify-center gap-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              pathname === "/create"
                ? "text-primary font-medium"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <PlusCircle className="h-5 w-5" aria-hidden="true" />
            <span>Create</span>
          </Link>
        </li>
        <li>
          <Link
            href={isAuthenticated ? "/profile" : "/login"}
            className={cn(
              "flex h-full flex-col items-center justify-center gap-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              pathname === "/profile"
                ? "text-primary font-medium"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <User className="h-5 w-5" aria-hidden="true" />
            <span>Profile</span>
          </Link>
        </li>
      </ul>
    </nav>
  );
}
