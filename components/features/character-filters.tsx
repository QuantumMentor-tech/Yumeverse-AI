"use client";

import * as React from "react";
import { Search, X } from "lucide-react";
import { CHARACTER_GENRES, type CharacterSort } from "@/lib/characters/queries";
import { getGenreLabel } from "@/lib/characters/schemas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface CharacterFiltersProps {
  selectedGenres: string[];
  onToggleGenre: (genre: string) => void;
  onClearGenres: () => void;
  search: string;
  onSearchChange: (value: string) => void;
  sort: CharacterSort;
  onSortChange: (sort: CharacterSort) => void;
}

export function CharacterFilters({
  selectedGenres,
  onToggleGenre,
  onClearGenres,
  search,
  onSearchChange,
  sort,
  onSortChange,
}: CharacterFiltersProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            placeholder="Search by name or tagline..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-9 rounded-chip bg-surface"
            aria-label="Filter characters by search"
          />
        </div>

        <div className="flex items-center gap-2" role="group" aria-label="Sort characters">
          <Button
            type="button"
            size="sm"
            variant={sort === "popular" ? "primary" : "secondary"}
            onClick={() => onSortChange("popular")}
            aria-pressed={sort === "popular"}
            className="rounded-chip"
          >
            Popular
          </Button>
          <Button
            type="button"
            size="sm"
            variant={sort === "new" ? "primary" : "secondary"}
            onClick={() => onSortChange("new")}
            aria-pressed={sort === "new"}
            className="rounded-chip"
          >
            New
          </Button>
        </div>
      </div>

      <div
        className="flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Filter by genre"
      >
        {CHARACTER_GENRES.map((genre) => {
          const isSelected = selectedGenres.includes(genre);
          return (
            <button
              key={genre}
              type="button"
              onClick={() => onToggleGenre(genre)}
              aria-pressed={isSelected}
              className={cn(
                "inline-flex min-h-[44px] items-center rounded-chip border px-3.5 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background md:min-h-[36px] md:py-1.5",
                isSelected
                  ? "border-primary bg-primary/20 text-foreground"
                  : "border-border bg-surface text-muted-foreground hover:border-primary/50 hover:text-foreground"
              )}
            >
              {getGenreLabel(genre)}
            </button>
          );
        })}

        {selectedGenres.length > 0 && (
          <button
            type="button"
            onClick={onClearGenres}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-chip px-3 py-2 text-xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-h-[36px] md:py-1.5"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Clear
          </button>
        )}
      </div>
    </div>
  );
}
