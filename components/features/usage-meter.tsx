"use client";

import * as React from "react";
import type { UserUsageSummary } from "@/lib/usage/quota";
import { DonationButton } from "@/components/features/donation-button";
import { cn } from "@/lib/utils";

export function UsageMeterBadge({
  refreshTick,
  onStatusChange,
}: {
  refreshTick?: number;
  onStatusChange?: (info: {
    quotaExceeded: boolean;
    resetsAt: string | null;
    serviceMode: string;
  }) => void;
}) {
  const [usage, setUsage] = React.useState<
    (UserUsageSummary & { serviceMode?: string }) | null
  >(null);

  React.useEffect(() => {
    let active = true;
    fetch("/api/usage")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setUsage(data);
        const exceeded =
          !data.exempt && data.messages.used >= data.messages.limit;
        onStatusChange?.({
          quotaExceeded: exceeded,
          resetsAt: data.resetsAt ?? null,
          serviceMode: data.serviceMode ?? "normal",
        });
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, [refreshTick, onStatusChange]);

  if (!usage || usage.exempt) return null;

  const ratio =
    usage.messages.limit > 0
      ? usage.messages.used / usage.messages.limit
      : 0;

  return (
    <span
      className={cn(
        "hidden sm:inline-flex items-center rounded-chip border px-2.5 py-1 text-[11px] font-medium",
        ratio >= 1
          ? "border-danger/50 bg-danger/15 text-danger"
          : ratio >= 0.8
            ? "border-warning/50 bg-warning/15 text-warning"
            : "border-border bg-surface-2 text-muted-foreground"
      )}
    >
      {usage.messages.used}/{usage.messages.limit} messages today
    </span>
  );
}

export function UsageSettingsCard({
  initialUsage,
  donationUrl,
}: {
  initialUsage: UserUsageSummary;
  donationUrl?: string;
}) {
  const rows = [
    { label: "Daily messages", ...initialUsage.messages },
    { label: "Regenerations & continues", ...initialUsage.regenerations },
    { label: "AI character drafts", ...initialUsage.drafts },
  ];

  const resetLocal = new Date(initialUsage.resetsAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="space-y-4">
      {initialUsage.exempt ? (
        <p className="text-sm text-success">Staff account (exempt from daily caps).</p>
      ) : (
        rows.map((row) => {
          const pct = Math.min(
            100,
            row.limit > 0 ? Math.round((row.used / row.limit) * 100) : 0
          );
          return (
            <div key={row.label} className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-foreground">{row.label}</span>
                <span
                  className={
                    pct >= 100
                      ? "text-danger font-semibold"
                      : pct >= 80
                        ? "text-warning font-semibold"
                        : "text-muted-foreground"
                  }
                >
                  {row.used} / {row.limit}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-chip bg-surface-2">
                <div
                  className={cn(
                    "h-full transition-all",
                    pct >= 100
                      ? "bg-danger"
                      : pct >= 80
                        ? "bg-warning"
                        : "bg-brand-gradient"
                  )}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-muted-foreground">
        <span>Resets daily at 00:00 UTC ({resetLocal} local time)</span>
        <DonationButton donationUrl={donationUrl} />
      </div>
    </div>
  );
}
