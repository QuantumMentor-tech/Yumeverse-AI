"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CHARACTER_GENRES, type CharacterSummary } from "@/lib/characters/queries";
import { copy } from "@/lib/copy";

interface OnboardingSheetProps {
  open: boolean;
  initialGenres?: string[];
  characters: CharacterSummary[];
  onClose?: () => void;
}

export function OnboardingSheet({
  open: initialOpen,
  initialGenres = [],
  characters,
  onClose,
}: OnboardingSheetProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(initialOpen);
  const [step, setStep] = React.useState<1 | 2 | 3>(1);
  const [selectedGenres, setSelectedGenres] =
    React.useState<string[]>(initialGenres);
  const [saving, setSaving] = React.useState(false);
  const dialogRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    setOpen(initialOpen);
  }, [initialOpen]);

  React.useEffect(() => {
    if (!open) return;
    dialogRef.current?.focus();
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        void handleSkip();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const matchedCharacters = React.useMemo(() => {
    if (selectedGenres.length === 0) return characters.slice(0, 4);
    const matches = characters.filter((c) =>
      c.genres?.some((g) => selectedGenres.includes(g))
    );
    const rest = characters.filter((c) => !matches.includes(c));
    return [...matches, ...rest].slice(0, 4);
  }, [characters, selectedGenres]);

  if (!open) return null;

  function toggleGenre(slug: string) {
    setSelectedGenres((prev) => {
      if (prev.includes(slug)) return prev.filter((g) => g !== slug);
      if (prev.length >= 3) return prev;
      return [...prev, slug];
    });
  }

  async function saveAndClose(skip: boolean) {
    setSaving(true);
    try {
      await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          skip
            ? { skip: true }
            : { preferredGenres: selectedGenres }
        ),
      });
    } catch {
      // Non-blocking
    } finally {
      setSaving(false);
      setOpen(false);
      onClose?.();
      router.refresh();
    }
  }

  async function handleSkip() {
    await saveAndClose(true);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="w-full max-w-lg rounded-card border border-border bg-surface p-6 shadow-xl outline-none animate-message-in"
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Step {step} of 3</span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleSkip}
            disabled={saving}
            aria-label="Skip onboarding"
            className="min-h-[44px] min-w-[44px] gap-1 text-muted-foreground"
          >
            <span>{copy.onboarding.skip}</span>
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        {step === 1 && (
          <div className="space-y-4">
            <div>
              <h2 id="onboarding-title" className="font-heading text-xl font-bold">
                {copy.onboarding.step1Title}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {copy.onboarding.step1Subtitle}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {CHARACTER_GENRES.map((genre) => {
                const active = selectedGenres.includes(genre);
                return (
                  <button
                    key={genre}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleGenre(genre)}
                    className={`min-h-[44px] rounded-chip border px-3.5 py-2 text-sm font-medium capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-surface-2 text-foreground hover:border-primary/60"
                    }`}
                  >
                    {genre.replace(/-/g, " ")}
                  </button>
                );
              })}
            </div>
            <div className="flex justify-end pt-2">
              <Button
                type="button"
                onClick={() => setStep(2)}
                className="min-h-[44px]"
              >
                {copy.onboarding.next}
              </Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div>
              <h2 id="onboarding-title" className="font-heading text-xl font-bold">
                {copy.onboarding.step2Title}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {copy.onboarding.step2Subtitle}
              </p>
            </div>
            <Card className="bg-surface-2">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Your memory controls</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-muted-foreground">
                <p>
                  View, pin, edit, or delete individual memories inside any chat, or turn off memory for a character at any time.
                </p>
                <Link
                  href="/settings"
                  className="inline-block font-medium text-primary underline-offset-4 hover:underline"
                >
                  Review Memory &amp; Privacy Settings
                </Link>
              </CardContent>
            </Card>
            <div className="flex items-center justify-between pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setStep(1)}
                className="min-h-[44px]"
              >
                {copy.onboarding.back}
              </Button>
              <Button
                type="button"
                onClick={() => setStep(3)}
                className="min-h-[44px]"
              >
                {copy.onboarding.next}
              </Button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div>
              <h2 id="onboarding-title" className="font-heading text-xl font-bold">
                {copy.onboarding.step3Title}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {copy.onboarding.step3Subtitle}
              </p>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {matchedCharacters.map((char) => (
                <Link
                  key={char.id}
                  href={`/character/${char.id}`}
                  onClick={() => void saveAndClose(false)}
                  className="flex flex-col rounded-card border border-border bg-surface-2 p-3 transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="font-heading text-sm font-semibold text-foreground">
                    {char.name}
                  </span>
                  <span className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                    {char.tagline}
                  </span>
                </Link>
              ))}
            </div>
            <div className="flex items-center justify-between pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setStep(2)}
                className="min-h-[44px]"
              >
                {copy.onboarding.back}
              </Button>
              <Button
                type="button"
                disabled={saving}
                onClick={() => void saveAndClose(false)}
                className="min-h-[44px]"
              >
                {copy.onboarding.finish}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
