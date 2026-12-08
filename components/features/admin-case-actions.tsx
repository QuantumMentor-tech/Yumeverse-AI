"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface AdminCaseActionsProps {
  reportId: string;
  targetType: string;
  targetId: string;
  isAdmin: boolean;
}

export function AdminCaseActions({
  reportId,
  targetType,
  targetId,
  isAdmin,
}: AdminCaseActionsProps) {
  const router = useRouter();
  const [reason, setReason] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function runAction(
    action: "dismiss" | "hide" | "remove" | "warn" | "suspend" | "ban"
  ) {
    if (isSubmitting) return;
    if (reason.trim().length < 2) {
      setError("Please enter a short reason before taking action.");
      return;
    }
    setError(null);
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/admin/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportId,
          targetType,
          targetId,
          action,
          reason: reason.trim(),
          durationHours: action === "suspend" ? 72 : undefined,
        }),
      });
      if (!res.ok) {
        const d = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(d?.error ?? "Action failed.");
        return;
      }
      router.push("/admin/reports");
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-4 rounded-card border border-border bg-surface p-4">
      <h2 className="font-heading text-base font-semibold">Take Action</h2>
      {error && <p className="text-xs text-danger">{error}</p>}
      <Input
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Required reason (shown generically to content owner)"
        aria-label="Moderation action reason"
      />
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={isSubmitting}
          onClick={() => void runAction("dismiss")}
        >
          Dismiss
        </Button>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={isSubmitting}
          onClick={() => void runAction("hide")}
        >
          Hide
        </Button>
        <Button
          type="button"
          size="sm"
          variant="danger"
          disabled={isSubmitting}
          onClick={() => void runAction("remove")}
        >
          Remove
        </Button>
        {targetType === "user" && (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={isSubmitting}
            onClick={() => void runAction("warn")}
          >
            Warn
          </Button>
        )}
        {isAdmin && targetType === "user" && (
          <>
            <Button
              type="button"
              size="sm"
              variant="danger"
              disabled={isSubmitting}
              onClick={() => void runAction("suspend")}
            >
              Suspend (72h)
            </Button>
            <Button
              type="button"
              size="sm"
              variant="danger"
              disabled={isSubmitting}
              onClick={() => void runAction("ban")}
            >
              Ban
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
