"use client";

import * as React from "react";
import { updateAdultModeAction } from "@/app/settings/actions";
import { ConfirmDialog } from "@/components/features/confirm-dialog";
import { cn } from "@/lib/utils";

export function AdultModeToggle({
  initialValue,
}: {
  initialValue: boolean;
}) {
  const [enabled, setEnabled] = React.useState(initialValue);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function savePreference(nextValue: boolean) {
    setIsSaving(true);
    setError(null);
    try {
      const res = await updateAdultModeAction({ adultMode: nextValue });
      if (!res.success) {
        setError(res.error ?? "Failed to update setting.");
        return;
      }
      setEnabled(Boolean(res.adultMode));
    } finally {
      setIsSaving(false);
      setConfirmOpen(false);
    }
  }

  function handleToggleClick() {
    if (isSaving) return;
    if (!enabled) {
      setConfirmOpen(true);
    } else {
      void savePreference(false);
    }
  }

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm font-medium text-foreground">
            Adult roleplay mode
          </p>
          <p className="text-xs text-muted-foreground">
            Allow mature themes between consenting adult fictional characters.
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label="Adult roleplay mode"
          disabled={isSaving}
          onClick={handleToggleClick}
          className={cn(
            "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-chip border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50",
            enabled
              ? "border-primary bg-primary"
              : "border-border bg-surface-2"
          )}
        >
          <span
            className={cn(
              "inline-block h-4 w-4 transform rounded-chip bg-foreground transition-transform",
              enabled ? "translate-x-6" : "translate-x-1"
            )}
          />
        </button>
      </div>

      {error && <p className="mt-2 text-xs text-danger">{error}</p>}

      <ConfirmDialog
        open={confirmOpen}
        title="Confirm mature content"
        description="You confirm you are 18 or older and want mature roleplay content."
        confirmLabel="I confirm (18+)"
        isLoading={isSaving}
        onConfirm={() => void savePreference(true)}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  );
}
