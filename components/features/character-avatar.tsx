import * as React from "react";
import { cn } from "@/lib/utils";

const GRADIENT_CLASSES: Record<string, string> = {
  "gradient:violet-pink": "from-primary/80 via-surface-2 to-accent/80",
  "gradient:indigo-cyan": "from-primary/70 via-surface-2 to-success/60",
  "gradient:pink-amber": "from-accent/80 via-surface-2 to-warning/70",
  "gradient:crimson-violet": "from-danger/70 via-surface-2 to-primary/80",
  "gradient:emerald-indigo": "from-success/70 via-surface-2 to-primary/80",
  "gradient:amber-rose": "from-warning/70 via-surface-2 to-accent/80",
  "gradient:rose-violet": "from-accent/70 via-surface-2 to-primary/80",
  "gradient:cyan-violet": "from-success/60 via-surface-2 to-primary/90",
  "gradient:pink-violet": "from-accent/80 via-surface-2 to-primary/70",
  "gradient:amber-violet": "from-warning/70 via-surface-2 to-primary/80",
  "gradient:emerald-cyan": "from-success/80 via-surface-2 to-primary/60",
  "gradient:amber-indigo": "from-warning/60 via-surface-2 to-primary/80",
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]?.slice(0, 2).toUpperCase() ?? "?";
  return `${parts[0]?.charAt(0) ?? ""}${parts[1]?.charAt(0) ?? ""}`.toUpperCase();
}

function getGradientClass(avatarUrl: string | null, name: string): string {
  if (avatarUrl && avatarUrl in GRADIENT_CLASSES) {
    return GRADIENT_CLASSES[avatarUrl] ?? "from-primary/80 via-surface-2 to-accent/80";
  }
  const keys = Object.values(GRADIENT_CLASSES);
  const hash = name.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return keys[hash % keys.length] ?? "from-primary/80 via-surface-2 to-accent/80";
}

export function CharacterAvatar({
  name,
  avatarUrl,
  className,
}: {
  name: string;
  avatarUrl: string | null;
  className?: string;
}) {
  const isImageUrl =
    Boolean(avatarUrl) &&
    (avatarUrl!.startsWith("http://") ||
      avatarUrl!.startsWith("https://") ||
      avatarUrl!.startsWith("/"));

  if (isImageUrl) {
    return (
      <div
        className={cn(
          "relative aspect-[3/4] w-full overflow-hidden rounded-t-card bg-surface-2",
          className
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={avatarUrl!}
          alt={`${name} avatar`}
          loading="lazy"
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  const gradientClass = getGradientClass(avatarUrl, name);
  const initials = getInitials(name);

  return (
    <div
      aria-label={`${name} avatar`}
      className={cn(
        "relative flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-t-card bg-gradient-to-br",
        gradientClass,
        className
      )}
    >
      <span className="font-heading text-3xl font-bold tracking-wider text-foreground/90 drop-shadow-sm select-none">
        {initials}
      </span>
    </div>
  );
}
