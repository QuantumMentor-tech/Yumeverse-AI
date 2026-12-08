import { describe, expect, it } from "vitest";
import {
  buildCharacterFilterQuery,
  decodeCursor,
  encodeCursor,
  normalizeSearchQuery,
  type FilterableQuery,
} from "@/lib/characters/queries";

interface RecordedCall {
  method: string;
  args: unknown[];
}

type MockBuilder = FilterableQuery<MockBuilder>;

function createMockQuery() {
  const calls: RecordedCall[] = [];
  const builder: MockBuilder = {
    eq(column, value) {
      calls.push({ method: "eq", args: [column, value] });
      return builder;
    },
    is(column, value) {
      calls.push({ method: "is", args: [column, value] });
      return builder;
    },
    overlaps(column, value) {
      calls.push({ method: "overlaps", args: [column, value] });
      return builder;
    },
    textSearch(column, query, options) {
      calls.push({ method: "textSearch", args: [column, query, options] });
      return builder;
    },
    or(filters) {
      calls.push({ method: "or", args: [filters] });
      return builder;
    },
    order(column, options) {
      calls.push({ method: "order", args: [column, options] });
      return builder;
    },
    limit(count) {
      calls.push({ method: "limit", args: [count] });
      return builder;
    },
  };
  return { builder, calls };
}

describe("buildCharacterFilterQuery", () => {
  it("always filters to public visibility and requests limit + 1", () => {
    const { builder, calls } = createMockQuery();
    buildCharacterFilterQuery(builder, { limit: 8 });

    expect(calls[0]).toEqual({ method: "eq", args: ["visibility", "public"] });
    expect(calls).toContainEqual({ method: "is", args: ["deleted_at", null] });
    expect(calls).toContainEqual({
      method: "eq",
      args: ["content_rating", "general"],
    });
    expect(calls[calls.length - 1]).toEqual({ method: "limit", args: [9] });
  });

  it("applies multi-select genre overlaps and full-text search", () => {
    const { builder, calls } = createMockQuery();
    buildCharacterFilterQuery(builder, {
      genres: ["sci-fi", "mystery"],
      search: "  neon   courier ",
      sort: "popular",
      limit: 8,
    });

    expect(calls).toContainEqual({
      method: "overlaps",
      args: ["genres", ["sci-fi", "mystery"]],
    });
    expect(calls).toContainEqual({
      method: "textSearch",
      args: ["fts", "neon courier", { type: "websearch", config: "english" }],
    });
    expect(calls).toContainEqual({
      method: "order",
      args: ["chat_count", { ascending: false }],
    });
  });

  it("applies cursor pagination and New sort ordering", () => {
    const { builder, calls } = createMockQuery();
    const cursor = encodeCursor(
      {
        id: "11111111-1111-4111-8111-111111111101",
        chat_count: 1420,
        created_at: "2026-12-01T00:00:00Z",
      },
      "new"
    );

    buildCharacterFilterQuery(builder, {
      sort: "new",
      cursor,
      limit: 6,
    });

    expect(calls).toContainEqual({
      method: "or",
      args: [
        "created_at.lt.2026-12-01T00:00:00Z,and(created_at.eq.2026-12-01T00:00:00Z,id.lt.11111111-1111-4111-8111-111111111101)",
      ],
    });
    expect(calls).toContainEqual({
      method: "order",
      args: ["created_at", { ascending: false }],
    });
    expect(calls[calls.length - 1]).toEqual({ method: "limit", args: [7] });
  });
});

describe("cursor & search helpers", () => {
  it("encodes and decodes popular cursors", () => {
    const encoded = encodeCursor(
      { id: "abc", chat_count: 500, created_at: "2026-01-01T00:00:00Z" },
      "popular"
    );
    expect(decodeCursor(encoded, "popular")).toEqual({ value: 500, id: "abc" });
  });

  it("normalizes search whitespace", () => {
    expect(normalizeSearchQuery("  dark   fantasy  ")).toBe("dark fantasy");
  });
});
