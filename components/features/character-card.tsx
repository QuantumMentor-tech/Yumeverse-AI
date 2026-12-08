import Link from "next/link";
import { MessageSquare } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CharacterAvatar } from "@/components/features/character-avatar";
import { StartChatButton } from "@/components/features/start-chat-button";
import { getGenreLabel } from "@/lib/characters/schemas";
import type { CharacterSummary } from "@/lib/characters/queries";

export function CharacterCard({ character }: { character: CharacterSummary }) {
  const visibleGenres = character.genres.slice(0, 3);
  const extraCount = Math.max(0, character.genres.length - 3);

  return (
    <Link
      href={`/character/${character.id}`}
      className="group block rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <Card className="h-full overflow-hidden transition-all duration-200 group-hover:border-primary/60 group-hover:-translate-y-0.5">
        <CharacterAvatar
          name={character.name}
          avatarUrl={character.avatar_url}
        />
        <CardContent className="flex flex-col gap-2 p-3 sm:p-4">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-heading text-base font-semibold leading-tight text-foreground line-clamp-1">
              {character.name}
            </h3>
            <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              {character.chat_count.toLocaleString()}
            </span>
          </div>

          {character.tagline && (
            <p className="text-xs sm:text-sm text-muted-foreground line-clamp-2 min-h-[2.5rem]">
              {character.tagline}
            </p>
          )}

          {visibleGenres.length > 0 && (
            <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
              {character.content_rating === "mature" && (
                <Badge variant="accent" className="text-[11px]">
                  18+
                </Badge>
              )}
              {visibleGenres.map((genre) => (
                <Badge key={genre} variant="default" className="text-[11px]">
                  {getGenreLabel(genre)}
                </Badge>
              ))}
              {extraCount > 0 && (
                <Badge variant="outline" className="text-[11px]">
                  +{extraCount}
                </Badge>
              )}
            </div>
          )}

          <div className="pt-2">
            <StartChatButton
              characterId={character.id}
              size="sm"
              variant="secondary"
              className="w-full"
              label="Chat"
            />
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
