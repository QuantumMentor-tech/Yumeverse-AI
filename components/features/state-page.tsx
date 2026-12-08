"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BrandEmptyIllustration } from "@/components/features/empty-state";

export interface StatePageProps {
  badge: string;
  title: string;
  description: string;
  primaryActionLabel: string;
  primaryActionHref?: string;
  onPrimaryAction?: () => void;
  secondaryActionLabel?: string;
  secondaryActionHref?: string;
}

export function StatePage({
  badge,
  title,
  description,
  primaryActionLabel,
  primaryActionHref,
  onPrimaryAction,
  secondaryActionLabel,
  secondaryActionHref,
}: StatePageProps) {
  return (
    <main
      id="main-content"
      className="flex min-h-[75vh] flex-col items-center justify-center px-4 py-12"
    >
      <Card className="w-full max-w-md text-center">
        <CardHeader className="items-center pb-2">
          <BrandEmptyIllustration className="mb-3 h-20 w-20" />
          <span className="inline-flex items-center rounded-chip border border-border bg-surface-2 px-3 py-1 text-xs font-medium text-muted-foreground">
            {badge}
          </span>
          <CardTitle className="mt-3 text-2xl">{title}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <p className="text-sm text-muted-foreground">{description}</p>
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
            {primaryActionHref ? (
              <Button asChild className="min-h-[44px]">
                <Link href={primaryActionHref}>{primaryActionLabel}</Link>
              </Button>
            ) : (
              <Button onClick={onPrimaryAction} className="min-h-[44px]">
                {primaryActionLabel}
              </Button>
            )}
            {secondaryActionLabel && secondaryActionHref && (
              <Button asChild variant="secondary" className="min-h-[44px]">
                <Link href={secondaryActionHref}>{secondaryActionLabel}</Link>
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
