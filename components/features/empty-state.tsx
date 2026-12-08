import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export function BrandEmptyIllustration({ className = "h-24 w-24" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id="yume-empty-grad" x1="8" y1="8" x2="88" y2="88" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.85" />
          <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0.85" />
        </linearGradient>
      </defs>
      <circle cx="48" cy="48" r="38" stroke="url(#yume-empty-grad)" strokeWidth="2" strokeDasharray="6 6" />
      <rect x="26" y="30" width="44" height="32" rx="10" fill="url(#yume-empty-grad)" fillOpacity="0.16" stroke="url(#yume-empty-grad)" strokeWidth="2" />
      <circle cx="40" cy="46" r="3" fill="var(--color-primary)" />
      <circle cx="56" cy="46" r="3" fill="var(--color-accent)" />
      <path d="M68 20L70 25L75 27L70 29L68 34L66 29L61 27L66 25L68 20Z" fill="var(--color-accent)" />
    </svg>
  );
}

export interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
  children?: React.ReactNode;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  actionHref,
  onAction,
  children,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-card border border-border bg-surface px-6 py-10 text-center">
      <BrandEmptyIllustration className="mb-4 h-20 w-20" />
      <h2 className="font-heading text-lg font-semibold text-foreground">{title}</h2>
      <p className="mt-1.5 max-w-md text-sm text-muted-foreground">{description}</p>
      {actionLabel && actionHref && (
        <Button asChild className="mt-5 min-h-[44px]">
          <Link href={actionHref}>{actionLabel}</Link>
        </Button>
      )}
      {actionLabel && onAction && !actionHref && (
        <Button onClick={onAction} className="mt-5 min-h-[44px]">
          {actionLabel}
        </Button>
      )}
      {children}
    </div>
  );
}
