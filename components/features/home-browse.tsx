import { CharacterGrid } from "@/components/features/character-grid";
import type { CharacterPageResult } from "@/lib/characters/queries";

interface HomeBrowseProps {
  displayName: string;
  initialData: CharacterPageResult;
  initialSearch?: string;
  adultMode?: boolean;
}

export function HomeBrowse({
  displayName,
  initialData,
  initialSearch,
  adultMode = false,
}: HomeBrowseProps) {
  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8">
      <div className="space-y-1">
        <h1 className="font-heading text-2xl font-bold sm:text-3xl">
          Welcome back, <span className="gradient-text">{displayName}</span>
        </h1>
        <p className="text-sm text-muted-foreground">
          Pick a character to explore their story and prepare for chat.
        </p>
      </div>

      <CharacterGrid
        initialData={initialData}
        initialSearch={initialSearch}
        adultMode={adultMode}
      />
    </div>
  );
}
