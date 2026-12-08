"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { Sparkles, X } from "lucide-react";
import { CharacterCard } from "@/components/features/character-card";
import { CharacterGrid } from "@/components/features/character-grid";
import { Button } from "@/components/ui/button";
import type { CharacterPageResult } from "@/lib/characters/queries";

const OnboardingSheet = dynamic(
  () =>
    import("@/components/features/onboarding-sheet").then(
      (mod) => mod.OnboardingSheet
    ),
  { ssr: false }
);

interface HomeBrowseProps {
  displayName: string;
  initialData: CharacterPageResult;
  initialSearch?: string;
  adultMode?: boolean;
  preferredGenres?: string[];
  onboardingCompleted?: boolean;
  isNewUser?: boolean;
}

const TIP_DISMISSED_KEY = "yume_home_tip_dismissed_v1";

export function HomeBrowse({
  displayName,
  initialData,
  initialSearch,
  adultMode = false,
  preferredGenres = [],
  onboardingCompleted = true,
  isNewUser = false,
}: HomeBrowseProps) {
  const [showTip, setShowTip] = React.useState(false);

  React.useEffect(() => {
    if (!isNewUser) return;
    try {
      if (!window.localStorage.getItem(TIP_DISMISSED_KEY)) {
        setShowTip(true);
      }
    } catch {
      // ignore
    }
  }, [isNewUser]);

  function dismissTip() {
    setShowTip(false);
    try {
      window.localStorage.setItem(TIP_DISMISSED_KEY, "1");
    } catch {
      // ignore
    }
  }

  const startHereItems = isNewUser && !initialSearch ? initialData.items.slice(0, 6) : [];
  const forYouItems =
    preferredGenres.length > 0 && !initialSearch
      ? initialData.items
          .filter((c) => c.genres?.some((g) => preferredGenres.includes(g)))
          .slice(0, 4)
      : [];

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8">
      <OnboardingSheet
        open={!onboardingCompleted}
        initialGenres={preferredGenres}
        characters={initialData.items}
      />

      <div className="space-y-1">
        <h1 className="font-heading text-2xl font-bold sm:text-3xl">
          Welcome back, <span className="gradient-text">{displayName}</span>
        </h1>
        <p className="text-sm text-muted-foreground">
          Pick a character to explore their story and start a chat.
        </p>
      </div>

      {showTip && (
        <div
          role="region"
          aria-label="Getting started tip"
          className="flex items-start justify-between gap-4 rounded-card border border-primary/40 bg-surface p-4"
        >
          <div className="flex items-start gap-3">
            <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <div className="space-y-1 text-sm">
              <p className="font-heading font-semibold text-foreground">
                Scene &amp; Memory work together
              </p>
              <p className="text-muted-foreground">
                Use <strong>Scene</strong> inside any chat to steer the genre or setting mid-story, and check <strong>Memory</strong> to view, edit, or pin what a character remembers about you.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={dismissTip}
            aria-label="Dismiss getting started tip"
            className="min-h-[44px] min-w-[44px] shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      )}

      {startHereItems.length > 0 && (
        <section aria-labelledby="start-here-heading" className="space-y-3">
          <h2 id="start-here-heading" className="font-heading text-lg font-semibold">
            Start here
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {startHereItems.map((character) => (
              <CharacterCard key={`start-${character.id}`} character={character} />
            ))}
          </div>
        </section>
      )}

      {forYouItems.length > 0 && (
        <section aria-labelledby="for-you-heading" className="space-y-3">
          <h2 id="for-you-heading" className="font-heading text-lg font-semibold">
            For you
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {forYouItems.map((character) => (
              <CharacterCard key={`foryou-${character.id}`} character={character} />
            ))}
          </div>
        </section>
      )}

      <CharacterGrid
        initialData={initialData}
        initialSearch={initialSearch}
        adultMode={adultMode}
      />
    </div>
  );
}
