"use client";

import * as React from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { getPasswordStrength, signupSchema } from "@/lib/validators/auth";
import { signupAction, type SignupActionResult } from "./actions";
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

export default function SignupPage() {
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [displayName, setDisplayName] = React.useState("");
  const [birthdate, setBirthdate] = React.useState("");
  const [inviteCode, setInviteCode] = React.useState("");
  const [acceptLegal, setAcceptLegal] = React.useState(false);
  const [fieldErrors, setFieldErrors] = React.useState<
    NonNullable<SignupActionResult["fieldErrors"]>
  >({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(
    null
  );
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = React.useState(false);

  const strength = getPasswordStrength(password);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFieldErrors({});
    setFormError(null);
    setSuccessMessage(null);

    const parsed = signupSchema.safeParse({
      email,
      password,
      displayName,
      birthdate,
    });

    if (!parsed.success) {
      const nextErrors: NonNullable<SignupActionResult["fieldErrors"]> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof typeof nextErrors;
        if (key && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    if (!acceptLegal) {
      setFormError(
        "Please accept the Terms of Service and Privacy Policy to continue."
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await signupAction({
        ...parsed.data,
        inviteCode: inviteCode.trim() || undefined,
      });
      if (!result.success) {
        if (result.fieldErrors) setFieldErrors(result.fieldErrors);
        if (result.formError) setFormError(result.formError);
        return;
      }
      setSuccessMessage(
        result.message ?? "Account created! Please check your email."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleGoogleSignup() {
    setFormError(null);
    setIsGoogleLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) {
        setFormError(
          "Could not start Google sign-in. Please check your configuration or use email."
        );
        setIsGoogleLoading(false);
      }
    } catch {
      setFormError("Network error. Please try again.");
      setIsGoogleLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl">Create your account</CardTitle>
        <CardDescription>
          Free AI character chat &amp; roleplay. Adults only (18+).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {formError && (
          <div
            role="alert"
            className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger"
          >
            {formError}
          </div>
        )}
        {successMessage && (
          <div
            role="status"
            className="rounded-md border border-success/40 bg-success/10 px-3 py-2 text-sm text-success"
          >
            {successMessage}
          </div>
        )}

        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={handleGoogleSignup}
          isLoading={isGoogleLoading}
          disabled={isSubmitting}
        >
          Continue with Google
        </Button>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-border" />
          <span className="mx-3 shrink text-xs uppercase text-muted-foreground">
            or
          </span>
          <div className="flex-grow border-t border-border" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="displayName">Display name</Label>
            <Input
              id="displayName"
              name="displayName"
              type="text"
              autoComplete="name"
              placeholder="Your name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              aria-invalid={Boolean(fieldErrors.displayName)}
            />
            {fieldErrors.displayName && (
              <p className="text-xs text-danger">{fieldErrors.displayName}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(fieldErrors.email)}
            />
            {fieldErrors.email && (
              <p className="text-xs text-danger">{fieldErrors.email}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="inviteCode">Invite code (if required)</Label>
            <Input
              id="inviteCode"
              name="inviteCode"
              type="text"
              placeholder="YUME-XXXXXXXX"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              placeholder="Minimum 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(fieldErrors.password)}
            />
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">
                At least 8 chars with a letter and a number
              </span>
              {password.length > 0 && (
                <span
                  className={
                    strength.label === "Strong"
                      ? "text-success"
                      : strength.label === "Fair"
                        ? "text-warning"
                        : "text-danger"
                  }
                >
                  {strength.label}
                </span>
              )}
            </div>
            {fieldErrors.password && (
              <p className="text-xs text-danger">{fieldErrors.password}</p>
            )}
          </div>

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

          <div className="space-y-2 rounded-md border border-border bg-surface-2/50 p-3 text-xs text-muted-foreground">
            <label className="flex items-start gap-2 cursor-pointer text-foreground">
              <input
                type="checkbox"
                checked={acceptLegal}
                onChange={(e) => setAcceptLegal(e.target.checked)}
                className="mt-0.5 h-4 w-4"
              />
              <span>
                I accept the{" "}
                <Link href="/terms" className="text-primary underline">
                  Terms of Service
                </Link>{" "}
                and{" "}
                <Link href="/privacy" className="text-primary underline">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>
            <p>
              Note: Conversations are processed by third-party AI model
              providers to generate character replies.
            </p>
          </div>

          <Button
            type="submit"
            className="w-full"
            isLoading={isSubmitting}
            disabled={isGoogleLoading}
          >
            Create account
          </Button>
        </form>
      </CardContent>
      <CardFooter className="justify-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link
          href="/login"
          className="ml-1 font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
        >
          Log in
        </Link>
      </CardFooter>
    </Card>
  );
}
