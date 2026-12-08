"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { acceptLegalUpdatesAction } from "./actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function AcceptLegalPage() {
  const router = useRouter();
  const [checked, setChecked] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleAccept() {
    if (!checked || isSubmitting) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await acceptLegalUpdatesAction();
      if (!res.success) {
        setError(res.error ?? "Failed to save.");
        return;
      }
      router.push("/");
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-8">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Updated Terms &amp; Privacy Policy</CardTitle>
          <CardDescription>
            Please review and accept our updated legal documents to continue.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          {error && <p className="text-xs text-danger">{error}</p>}
          <p className="text-muted-foreground">
            Read the{" "}
            <Link href="/terms" className="text-primary underline">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="text-primary underline">
              Privacy Policy
            </Link>
            .
          </p>
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              className="mt-1 h-4 w-4"
            />
            <span>
              I accept the updated Terms of Service and Privacy Policy.
            </span>
          </label>
        </CardContent>
        <CardFooter className="justify-between">
          <form action="/logout" method="post">
            <Button type="submit" variant="ghost" size="sm">
              Log out
            </Button>
          </form>
          <Button
            type="button"
            disabled={!checked}
            isLoading={isSubmitting}
            onClick={() => void handleAccept()}
          >
            Accept &amp; Continue
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
