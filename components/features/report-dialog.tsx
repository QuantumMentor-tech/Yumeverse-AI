"use client";

import * as React from "react";
import { Flag, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const REASONS = [
  "underage or childlike character",
  "real person",
  "hateful content",
  "spam",
  "other",
] as const;

export function ReportDialog({
  targetId,
  targetType = "character",
}: {
  targetId: string;
  targetType?: "character" | "avatar" | "message" | "user";
}) {
  const [open, setOpen] = React.useState(false);
  const [reason, setReason] = React.useState<(typeof REASONS)[number]>(
    "underage or childlike character"
  );
  const [note, setNote] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [submitted, setSubmitted] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType,
          targetId,
          reason,
          note: note.trim(),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;

      if (!res.ok) {
        setError(data?.error?.message ?? "Could not submit report.");
        return;
      }

      setSubmitted(true);
      setTimeout(() => setOpen(false), 1200);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
      >
        <Flag className="h-4 w-4" aria-hidden="true" />
        Report
      </Button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Report character"
        >
          <Card className="w-full max-w-md shadow-xl">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Report character</CardTitle>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() => setOpen(false)}
                  aria-label="Close report dialog"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <CardDescription>
                Help keep Yumeverse safe and compliant.
              </CardDescription>
            </CardHeader>

            <form onSubmit={handleSubmit}>
              <CardContent className="space-y-4">
                {error && (
                  <p role="alert" className="text-xs text-danger">
                    {error}
                  </p>
                )}
                {submitted && (
                  <p role="status" className="text-xs text-success">
                    Report submitted. Thank you.
                  </p>
                )}

                <div className="space-y-1.5">
                  <label
                    htmlFor="report-reason"
                    className="text-xs font-medium text-foreground"
                  >
                    Reason
                  </label>
                  <select
                    id="report-reason"
                    value={reason}
                    onChange={(e) =>
                      setReason(e.target.value as (typeof REASONS)[number])
                    }
                    className="h-10 w-full rounded-md border border-border bg-surface-2 px-3 text-sm text-foreground"
                  >
                    {REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="report-note"
                    className="text-xs font-medium text-foreground"
                  >
                    Optional note (max 300 chars)
                  </label>
                  <textarea
                    id="report-note"
                    rows={3}
                    maxLength={300}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Additional context..."
                    className="w-full rounded-md border border-border bg-surface-2 p-2.5 text-sm text-foreground"
                  />
                </div>
              </CardContent>
              <CardFooter className="justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  variant="danger"
                  isLoading={isSubmitting}
                  disabled={submitted}
                >
                  Submit report
                </Button>
              </CardFooter>
            </form>
          </Card>
        </div>
      )}
    </>
  );
}
