"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { onboardingSchema } from "@/lib/validators/auth";
import {
  completeOnboardingAction,
  type OnboardingActionResult,
} from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function OnboardingPage() {
  const router = useRouter();
  const [birthdate, setBirthdate] = React.useState("");
  const [displayName, setDisplayName] = React.useState("");
  const [fieldErrors, setFieldErrors] = React.useState<
    NonNullable<OnboardingActionResult["fieldErrors"]>
  >({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFieldErrors({});
    setFormError(null);

    const parsed = onboardingSchema.safeParse({ birthdate, displayName });
    if (!parsed.success) {
      const nextErrors: NonNullable<OnboardingActionResult["fieldErrors"]> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof typeof nextErrors;
        if (key && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await completeOnboardingAction({
        birthdate: parsed.data.birthdate,
        displayName: parsed.data.displayName,
      });

      if (!result.success) {
        if (result.fieldErrors) setFieldErrors(result.fieldErrors);
        if (result.formError) setFormError(result.formError);
        return;
      }

      router.push("/");
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-8">
      <Link
        href="/"
        className="mb-6 font-heading text-2xl font-bold tracking-tight gradient-text"
      >
        Yumeverse
      </Link>
      <main id="main-content" className="w-full max-w-md">
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Confirm your age</CardTitle>
            <CardDescription>
              Yumeverse is for adults only (18+). Please confirm your birthdate
              to continue.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {formError && (
              <div
                role="alert"
                className="mb-4 rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger"
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="birthdate">Birthdate (18+ required)</Label>
                <Input
                  id="birthdate"
                  name="birthdate"
                  type="date"
                  value={birthdate}
                  onChange={(e) => setBirthdate(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.birthdate)}
                />
                {fieldErrors.birthdate && (
                  <p className="text-xs text-danger">{fieldErrors.birthdate}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="displayName">Display name (optional)</Label>
                <Input
                  id="displayName"
                  name="displayName"
                  type="text"
                  placeholder="How characters will know you"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.displayName)}
                />
                {fieldErrors.displayName && (
                  <p className="text-xs text-danger">
                    {fieldErrors.displayName}
                  </p>
                )}
              </div>

              <Button type="submit" className="w-full" isLoading={isSubmitting}>
                Continue to Yumeverse
              </Button>
            </form>
          </CardContent>
          <CardFooter className="justify-center">
            <form action="/logout" method="post">
              <Button type="submit" variant="ghost" size="sm">
                Log out
              </Button>
            </form>
          </CardFooter>
        </Card>
      </main>
    </div>
  );
}
