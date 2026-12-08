"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function AppealsPage() {
  const [reason, setReason] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [submitted, setSubmitted] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;
    setError(null);
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/appeals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() }),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;

      if (!res.ok) {
        setError(data?.error?.message ?? "Could not submit appeal.");
        return;
      }
      setSubmitted(true);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-8">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <CardTitle>Submit an Appeal</CardTitle>
          <CardDescription>
            Explain why you believe a moderation action or restriction should be
            reviewed (max 1000 characters).
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            {error && <p className="text-xs text-danger">{error}</p>}
            {submitted ? (
              <p className="text-sm text-success">
                Your appeal has been submitted and will be reviewed by an
                administrator.
              </p>
            ) : (
              <textarea
                rows={5}
                maxLength={1000}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Provide clear context for your appeal..."
                aria-label="Appeal reason"
                className="w-full rounded-md border border-border bg-surface-2 p-3 text-sm text-foreground"
              />
            )}
          </CardContent>
          <CardFooter className="justify-between">
            <Button asChild variant="ghost" size="sm">
              <Link href="/">Back</Link>
            </Button>
            {!submitted && (
              <Button
                type="submit"
                size="sm"
                isLoading={isSubmitting}
                disabled={reason.trim().length < 10}
              >
                Submit appeal
              </Button>
            )}
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
