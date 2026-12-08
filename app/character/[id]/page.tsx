import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Edit2, MessageSquare } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { StatePage } from "@/components/features/state-page";
import type { CharacterDetail } from "@/lib/characters/queries";
import {
  getCachedCharacterDetail,
  setCachedCharacterDetail,
} from "@/lib/characters/cache";
import { getGenreLabel } from "@/lib/characters/schemas";
import { AppShell } from "@/components/features/app-shell";
import { CharacterAvatar } from "@/components/features/character-avatar";
import { MatureInterstitial } from "@/components/features/mature-interstitial";
import { ReportDialog } from "@/components/features/report-dialog";
import { getContentPolicy } from "@/lib/safety/policy";
import { StartChatButton } from "@/components/features/start-chat-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: { id: string };
}): Promise<Metadata> {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const siteNoindex = process.env.SITE_NOINDEX !== "false";

  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return { title: "Character — Yumeverse" };
  }

  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("characters")
      .select("name, tagline, visibility, content_rating, moderation_status, deleted_at")
      .eq("id", params.id)
      .maybeSingle();

    if (
      !data ||
      data.deleted_at ||
      data.visibility !== "public" ||
      data.moderation_status !== "visible" ||
      data.content_rating === "mature"
    ) {
      return {
        title: "Character — Yumeverse",
        robots: { index: false, follow: false },
      };
    }

    const ogImage = `${siteUrl}/api/og/character/${params.id}`;
    return {
      title: `${data.name} — Yumeverse`,
      description: data.tagline || "Chat with this AI character on Yumeverse.",
      alternates: { canonical: `${siteUrl}/character/${params.id}` },
      robots: siteNoindex ? { index: false, follow: false } : undefined,
      openGraph: {
        title: `${data.name} — Yumeverse`,
        description: data.tagline || "Chat with this AI character on Yumeverse.",
        images: [{ url: ogImage, width: 1200, height: 630, alt: data.name }],
      },
      twitter: {
        card: "summary_large_image",
        title: `${data.name} — Yumeverse`,
        description: data.tagline || "Chat with this AI character on Yumeverse.",
        images: [ogImage],
      },
    };
  } catch {
    return { title: "Character — Yumeverse" };
  }
}

export default async function CharacterDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const policy = await getContentPolicy(user?.id ?? null);

  let data: (CharacterDetail & { moderation_status?: string }) | null =
    await getCachedCharacterDetail(params.id, policy.canViewMature);

  if (!data) {
    const res = await supabase
      .from("characters")
      .select(
        "id, creator_id, is_official, deleted_at, moderation_status, name, tagline, avatar_url, personality, backstory, speaking_style, greeting, alternate_greetings, example_dialogues, scenario, age, genres, visibility, content_rating, chat_count, created_at"
      )
      .eq("id", params.id)
      .is("deleted_at", null)
      .maybeSingle();

    if (!res.error && res.data) {
      data = res.data as CharacterDetail & { moderation_status?: string };
      if (data.visibility === "public" && data.moderation_status === "visible") {
        await setCachedCharacterDetail(params.id, policy.canViewMature, data);
      }
    }
  }

  if (!data) {
    notFound();
  }

  const character = data as CharacterDetail & { moderation_status?: string };
  const isOwner =
    Boolean(user) &&
    character.creator_id === user?.id &&
    !character.is_official;

  if (character.moderation_status !== "visible" && !isOwner) {
    notFound();
  }
  if (character.content_rating === "mature" && !policy.canViewMature) {
    return (
      <AppShell>
        <StatePage
          badge="18+ Mature Gate"
          title="Mature content"
          description="This content requires an 18+ account with mature mode enabled in Settings."
          primaryActionLabel={user ? "Open Settings" : "Sign in"}
          primaryActionHref={user ? "/settings" : "/login"}
          secondaryActionLabel="Back to home"
          secondaryActionHref="/"
        />
      </AppShell>
    );
  }

  const isPublicGeneral =
    character.visibility === "public" &&
    character.moderation_status === "visible" &&
    character.content_rating === "general";

  const jsonLd = isPublicGeneral
    ? {
        "@context": "https://schema.org",
        "@type": "CreativeWork",
        name: character.name,
        description: character.tagline,
      }
    : null;

  const content = (
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
        {jsonLd && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
          />
        )}
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to characters
        </Link>

        <div className="grid gap-6 md:grid-cols-[280px_1fr]">
          <div className="space-y-4">
            <Card className="overflow-hidden">
              <CharacterAvatar
                name={character.name}
                avatarUrl={character.avatar_url}
              />
            </Card>

            <StartChatButton
              characterId={character.id}
              className="w-full"
              label="Chat"
            />

            <div className="flex items-center justify-between gap-2">
              {isOwner && (
                <Button asChild variant="secondary" size="sm" className="flex-1">
                  <Link href={`/character/${character.id}/edit`}>
                    <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </Link>
                </Button>
              )}
              <ReportDialog targetId={character.id} />
            </div>
          </div>

          <div className="space-y-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="font-heading text-3xl font-bold">
                  {character.name}
                </h1>
                <Badge variant="primary">Age {character.age}</Badge>
                <Badge
                  variant={
                    character.content_rating === "mature" ? "accent" : "outline"
                  }
                >
                  {character.content_rating === "mature"
                    ? "Mature (18+)"
                    : "General"}
                </Badge>
                <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                  <MessageSquare className="h-4 w-4" aria-hidden="true" />
                  {character.chat_count.toLocaleString()} chats
                </span>
              </div>

              {character.tagline && (
                <p className="text-base text-muted-foreground">
                  {character.tagline}
                </p>
              )}

              {character.genres.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {character.genres.map((genre) => (
                    <Badge key={genre} variant="default">
                      {getGenreLabel(genre)}
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            {character.greeting && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Opening Greeting</CardTitle>
                </CardHeader>
                <CardContent>
                  <blockquote className="border-l-2 border-primary pl-4 italic text-sm text-foreground/90">
                    &ldquo;{character.greeting}&rdquo;
                  </blockquote>
                </CardContent>
              </Card>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              {character.personality && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Personality</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground">
                      {character.personality}
                    </p>
                  </CardContent>
                </Card>
              )}

              {character.speaking_style && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Speaking Style</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground">
                      {character.speaking_style}
                    </p>
                  </CardContent>
                </Card>
              )}

              {character.backstory && (
                <Card className="sm:col-span-2">
                  <CardHeader>
                    <CardTitle className="text-base">Backstory</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground">
                      {character.backstory}
                    </p>
                  </CardContent>
                </Card>
              )}

              {character.scenario && (
                <Card className="sm:col-span-2">
                  <CardHeader>
                    <CardTitle className="text-base">Scenario</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground">
                      {character.scenario}
                    </p>
                  </CardContent>
                </Card>
              )}

              {character.example_dialogues &&
                character.example_dialogues.length > 0 && (
                  <Card className="sm:col-span-2">
                    <CardHeader>
                      <CardTitle className="text-base">How they talk</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {character.example_dialogues.map((pair, idx) => (
                        <div
                          key={idx}
                          className="space-y-1.5 rounded-md border border-border bg-surface-2/50 p-3 text-sm"
                        >
                          <p className="text-muted-foreground">
                            <span className="font-semibold text-foreground">
                              User:
                            </span>{" "}
                            {pair.user}
                          </p>
                          <p className="text-foreground/90">
                            <span className="font-semibold text-primary">
                              {character.name}:
                            </span>{" "}
                            {pair.character}
                          </p>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                )}
            </div>
          </div>
        </div>
      </div>
  );

  return (
    <AppShell>
      {character.content_rating === "mature" ? (
        <MatureInterstitial characterId={character.id}>
          {content}
        </MatureInterstitial>
      ) : (
        content
      )}
    </AppShell>
  );
}
