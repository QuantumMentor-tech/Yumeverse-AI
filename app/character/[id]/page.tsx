import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MessageSquare, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import type { CharacterDetail } from "@/lib/characters/queries";
import { AppShell } from "@/components/features/app-shell";
import { CharacterAvatar } from "@/components/features/character-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export const dynamic = "force-dynamic";

export default async function CharacterDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("characters")
    .select(
      "id, creator_id, name, tagline, avatar_url, personality, backstory, speaking_style, greeting, scenario, age, genres, visibility, chat_count, created_at"
    )
    .eq("id", params.id)
    .maybeSingle();

  if (error || !data) {
    notFound();
  }

  const character = data as CharacterDetail;

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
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

            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span tabIndex={0} className="block w-full">
                    <Button
                      type="button"
                      size="lg"
                      className="w-full"
                      disabled
                      aria-disabled="true"
                    >
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                      Chat (Coming in Phase 2)
                    </Button>
                  </span>
                </TooltipTrigger>
                <TooltipContent>Chat opens in Phase 2</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>

          <div className="space-y-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="font-heading text-3xl font-bold">
                  {character.name}
                </h1>
                <Badge variant="primary">Age {character.age}</Badge>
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
                      {genre}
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
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
