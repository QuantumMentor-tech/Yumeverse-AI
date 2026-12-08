import type { SupabaseClient } from "@supabase/supabase-js";
import {
  ALLOWED_GENRE_SLUGS,
  type ExampleDialogue,
} from "@/lib/characters/schemas";

export const CHARACTER_GENRES = ALLOWED_GENRE_SLUGS;

export type CharacterSort = "popular" | "new";

export interface CharacterSummary {
  id: string;
  name: string;
  tagline: string | null;
  avatar_url: string | null;
  genres: string[];
  content_rating?: "general" | "mature";
  chat_count: number;
  created_at: string;
}

export interface CharacterDetail extends CharacterSummary {
  creator_id: string | null;
  is_official?: boolean;
  personality: string | null;
  backstory: string | null;
  speaking_style: string | null;
  greeting: string | null;
  alternate_greetings?: string[];
  example_dialogues?: ExampleDialogue[];
  scenario: string | null;
  age: number;
  visibility: "public" | "private";
}

export interface CharacterQueryParams {
  genres?: string[];
  search?: string;
  sort?: CharacterSort;
  cursor?: string | null;
  limit?: number;
  adultMode?: boolean;
}

export interface CharacterPageResult {
  items: CharacterSummary[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface FilterableQuery<T = unknown> {
  eq(column: string, value: unknown): T;
  is(column: string, value: unknown): T;
  overlaps(column: string, value: readonly string[]): T;
  textSearch(
    column: string,
    query: string,
    options?: { type?: "plain" | "phrase" | "websearch"; config?: string }
  ): T;
  or(filters: string): T;
  order(column: string, options?: { ascending?: boolean }): T;
  limit(count: number): T;
}

export function encodeCursor(
  item: Pick<CharacterSummary, "id" | "chat_count" | "created_at">,
  sort: CharacterSort
): string {
  if (sort === "popular") {
    return `${item.chat_count}|${item.id}`;
  }
  return `${item.created_at}|${item.id}`;
}

export function decodeCursor(
  cursor: string,
  sort: CharacterSort
): { value: string | number; id: string } | null {
  const parts = cursor.split("|");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;

  if (sort === "popular") {
    const num = Number(parts[0]);
    if (!Number.isFinite(num)) return null;
    return { value: num, id: parts[1] };
  }

  return { value: parts[0], id: parts[1] };
}

export function normalizeSearchQuery(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

export function buildCharacterFilterQuery<T extends FilterableQuery<T>>(
  baseQuery: T,
  params: CharacterQueryParams
): T {
  const {
    genres = [],
    search = "",
    sort = "popular",
    cursor = null,
    limit = 8,
    adultMode = false,
  } = params;

  let query = baseQuery
    .eq("visibility", "public")
    .eq("moderation_status", "visible")
    .is("deleted_at", null);

  if (!adultMode) {
    query = query.eq("content_rating", "general");
  }

  const validGenres = genres.filter((g) => g.trim().length > 0);
  if (validGenres.length > 0) {
    query = query.overlaps("genres", validGenres);
  }

  const normalizedSearch = normalizeSearchQuery(search);
  if (normalizedSearch.length > 0) {
    query = query.textSearch("fts", normalizedSearch, {
      type: "websearch",
      config: "english",
    });
  }

  if (cursor) {
    const decoded = decodeCursor(cursor, sort);
    if (decoded) {
      if (sort === "popular") {
        query = query.or(
          `chat_count.lt.${decoded.value},and(chat_count.eq.${decoded.value},id.lt.${decoded.id})`
        );
      } else {
        query = query.or(
          `created_at.lt.${decoded.value},and(created_at.eq.${decoded.value},id.lt.${decoded.id})`
        );
      }
    }
  }

  if (sort === "popular") {
    query = query
      .order("chat_count", { ascending: false })
      .order("id", { ascending: false });
  } else {
    query = query
      .order("created_at", { ascending: false })
      .order("id", { ascending: false });
  }

  return query.limit(limit + 1);
}

export async function fetchCharacters(
  supabase: SupabaseClient,
  params: CharacterQueryParams
): Promise<CharacterPageResult> {
  const sort = params.sort ?? "popular";
  const limit = params.limit ?? 8;

  const baseQuery = supabase
    .from("characters")
    .select(
      "id, name, tagline, avatar_url, genres, content_rating, chat_count, created_at"
    );

  const query = buildCharacterFilterQuery(
    baseQuery as unknown as FilterableQuery<typeof baseQuery>,
    { ...params, sort, limit }
  ) as unknown as typeof baseQuery;

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }

  const rows = (data ?? []) as CharacterSummary[];
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const lastItem = items[items.length - 1];
  const nextCursor =
    hasMore && lastItem ? encodeCursor(lastItem, sort) : null;

  return {
    items,
    nextCursor,
    hasMore,
  };
}
