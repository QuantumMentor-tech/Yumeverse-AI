"use client";

import * as React from "react";
import { AlertCircle, SearchX } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  fetchCharacters,
  type CharacterPageResult,
  type CharacterSort,
  type CharacterSummary,
} from "@/lib/characters/queries";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CharacterCard } from "@/components/features/character-card";
import { CharacterFilters } from "@/components/features/character-filters";

interface CharacterGridProps {
  initialData: CharacterPageResult;
  initialSearch?: string;
  pageSize?: number;
  adultMode?: boolean;
}

function CharacterGridSkeleton() {
  return (
    <div
      className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
      aria-label="Loading characters"
    >
      {Array.from({ length: 8 }).map((_, idx) => (
        <div
          key={idx}
          className="overflow-hidden rounded-card border border-border bg-surface"
        >
          <Skeleton className="aspect-[3/4] w-full rounded-none" />
          <div className="space-y-2 p-4">
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CharacterGrid({
  initialData,
  initialSearch = "",
  pageSize = 8,
  adultMode = false,
}: CharacterGridProps) {
  const [items, setItems] = React.useState<CharacterSummary[]>(
    initialData.items
  );
  const [nextCursor, setNextCursor] = React.useState<string | null>(
    initialData.nextCursor
  );
  const [hasMore, setHasMore] = React.useState<boolean>(initialData.hasMore);

  const [selectedGenres, setSelectedGenres] = React.useState<string[]>([]);
  const [search, setSearch] = React.useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = React.useState(initialSearch);
  const [sort, setSort] = React.useState<CharacterSort>("popular");

  const [isLoading, setIsLoading] = React.useState(false);
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const isFirstRender = React.useRef(true);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const loadFiltered = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const res = await fetchCharacters(supabase, {
        genres: selectedGenres,
        search: debouncedSearch,
        sort,
        cursor: null,
        limit: pageSize,
        adultMode,
      });
      setItems(res.items);
      setNextCursor(res.nextCursor);
      setHasMore(res.hasMore);
    } catch {
      setError("Failed to load characters. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, [selectedGenres, debouncedSearch, sort, pageSize, adultMode]);

  React.useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    void loadFiltered();
  }, [loadFiltered]);

  async function handleLoadMore() {
    if (!nextCursor || isLoadingMore) return;
    setIsLoadingMore(true);
    setError(null);
    try {
      const supabase = createClient();
      const res = await fetchCharacters(supabase, {
        genres: selectedGenres,
        search: debouncedSearch,
        sort,
        cursor: nextCursor,
        limit: pageSize,
        adultMode,
      });
      setItems((prev) => [...prev, ...res.items]);
      setNextCursor(res.nextCursor);
      setHasMore(res.hasMore);
    } catch {
      setError("Failed to load more characters. Please try again.");
    } finally {
      setIsLoadingMore(false);
    }
  }

  function handleToggleGenre(genre: string) {
    setSelectedGenres((prev) =>
      prev.includes(genre) ? prev.filter((g) => g !== genre) : [...prev, genre]
    );
  }

  return (
    <section id="browse" className="space-y-6">
      <CharacterFilters
        selectedGenres={selectedGenres}
        onToggleGenre={handleToggleGenre}
        onClearGenres={() => setSelectedGenres([])}
        search={search}
        onSearchChange={setSearch}
        sort={sort}
        onSortChange={setSort}
      />

      {error && (
        <div
          role="alert"
          className="flex flex-col items-center justify-center gap-3 rounded-card border border-danger/40 bg-surface p-8 text-center"
        >
          <AlertCircle className="h-8 w-8 text-danger" aria-hidden="true" />
          <p className="text-sm text-foreground">{error}</p>
          <Button type="button" variant="secondary" onClick={loadFiltered}>
            Retry
          </Button>
        </div>
      )}

      {isLoading ? (
        <CharacterGridSkeleton />
      ) : items.length === 0 && !error ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-card border border-border bg-surface p-12 text-center">
          <SearchX
            className="h-10 w-10 text-muted-foreground"
            aria-hidden="true"
          />
          <h3 className="font-heading text-lg font-semibold">
            No characters match
          </h3>
          <p className="text-sm text-muted-foreground">
            Try clearing some genre filters or searching a different keyword.
          </p>
          {(selectedGenres.length > 0 || search.length > 0) && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setSelectedGenres([]);
                setSearch("");
              }}
            >
              Reset filters
            </Button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {items.map((character) => (
              <CharacterCard key={character.id} character={character} />
            ))}
          </div>

          {hasMore && (
            <div className="flex justify-center pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={handleLoadMore}
                isLoading={isLoadingMore}
              >
                Load more
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
