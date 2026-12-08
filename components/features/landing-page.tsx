import Link from "next/link";
import { ShieldCheck, Sparkles, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CharacterCard } from "@/components/features/character-card";
import { CharacterGrid } from "@/components/features/character-grid";
import { AdSlot } from "@/components/features/ad-slot";
import type {
  CharacterPageResult,
  CharacterSummary,
} from "@/lib/characters/queries";

interface LandingPageProps {
  featuredCharacters: CharacterSummary[];
  initialBrowseData: CharacterPageResult;
  initialSearch?: string;
}

const FEATURES = [
  {
    icon: Sparkles,
    title: "Distinct Personalities",
    description:
      "Every character has a crafted backstory, speaking style, and opening scenario.",
  },
  {
    icon: Users,
    title: "Free to Explore",
    description:
      "Browse genres from cyberpunk to dark fantasy and jump into roleplay for free.",
  },
  {
    icon: ShieldCheck,
    title: "Adults Only (18+)",
    description:
      "Age-verified community with private characters and clear safety controls.",
  },
];

export function LandingPage({
  featuredCharacters,
  initialBrowseData,
  initialSearch,
}: LandingPageProps) {
  const adsEnabled = process.env.ADS_ENABLED === "true";
  const adsProvider = process.env.ADS_PROVIDER || "none";

  return (
    <div className="mx-auto max-w-7xl space-y-16 px-4 py-8 md:py-12">
      {/* Hero */}
      <section className="mx-auto max-w-3xl space-y-6 text-center">
        <p className="inline-flex items-center rounded-chip border border-border bg-surface px-3 py-1 text-xs font-medium text-muted-foreground">
          Adults only (18+) • Free AI Character Roleplay
        </p>
        <h1 className="font-heading text-4xl font-bold tracking-tight sm:text-5xl">
          Step into worlds built for{" "}
          <span className="gradient-text">unforgettable roleplay</span>
        </h1>
        <p className="text-base text-muted-foreground sm:text-lg">
          Meet original AI characters with deep lore, distinct voices, and
          immersive scenarios—completely free to start.
        </p>
        <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button asChild size="lg" className="w-full sm:w-auto">
            <Link href="/signup">Start chatting free</Link>
          </Button>
          <Button
            asChild
            size="lg"
            variant="secondary"
            className="w-full sm:w-auto"
          >
            <a href="#browse">Browse characters</a>
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          By signing up, you confirm that you are 18 years of age or older.
        </p>
      </section>

      {/* 3-Feature Row */}
      <section aria-label="Platform highlights" className="grid gap-4 md:grid-cols-3">
        {FEATURES.map((feature) => {
          const Icon = feature.icon;
          return (
            <Card key={feature.title}>
              <CardHeader>
                <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-md bg-primary/15 text-primary">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <CardTitle>{feature.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  {feature.description}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </section>

      {/* Featured Characters Row (6 cards) */}
      {featuredCharacters.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-2xl font-bold">
              Featured characters
            </h2>
            <a
              href="#browse"
              className="text-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
            >
              See all
            </a>
          </div>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
            {featuredCharacters.map((character) => (
              <CharacterCard key={character.id} character={character} />
            ))}
          </div>
        </section>
      )}

      {/* Interactive Browse */}
      <div className="space-y-4">
        <h2 className="font-heading text-2xl font-bold">Explore all characters</h2>
        <CharacterGrid
          initialData={initialBrowseData}
          initialSearch={initialSearch}
        />
      </div>

      <AdSlot
        enabled={adsEnabled}
        provider={adsProvider}
        adultModeOn={false}
        slotId="landing-bottom"
      />

      {/* Final CTA */}
      <section className="rounded-card border border-border bg-surface p-8 text-center space-y-4">
        <h2 className="font-heading text-2xl font-bold sm:text-3xl">
          Ready to meet your next favorite character?
        </h2>
        <p className="mx-auto max-w-xl text-sm text-muted-foreground">
          Create a free account in seconds. Must be 18+ to join Yumeverse.
        </p>
        <Button asChild size="lg">
          <Link href="/signup">Start chatting free</Link>
        </Button>
      </section>
    </div>
  );
}
