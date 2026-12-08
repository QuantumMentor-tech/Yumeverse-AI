import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  EmbeddingError,
  embedBatch,
  embedText,
  normalizeEmbeddingText,
} from "@/lib/memory/embeddings";

describe("embedding adapter", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      EMBEDDING_BASE_URL: "https://mock-embed.local/v1",
      EMBEDDING_API_KEY: "test-key",
      EMBEDDING_MODEL: "test-embed-model",
      EMBEDDING_DIM: "4",
      EMBEDDING_TIMEOUT_MS: "200",
    };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("normalizes whitespace and caps at 2000 chars", () => {
    expect(normalizeEmbeddingText("  hello   world \n test  ")).toBe(
      "hello world test"
    );
    expect(normalizeEmbeddingText("a".repeat(2500))).toHaveLength(2000);
  });

  it("returns vectors sorted by index on success", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: [
            { index: 1, embedding: [0.5, 0.5, 0.5, 0.5] },
            { index: 0, embedding: [1, 0, 0, 0] },
          ],
        }),
        { status: 200 }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await embedBatch(["first", "second"]);
    expect(res).toEqual([
      [1, 0, 0, 0],
      [0.5, 0.5, 0.5, 0.5],
    ]);
  });

  it("throws EMBEDDING_DIM_MISMATCH when vector length mismatches", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ data: [{ index: 0, embedding: [1, 2] }] }),
        { status: 200 }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(embedText("hello")).rejects.toMatchObject({
      code: "EMBEDDING_DIM_MISMATCH",
    } satisfies Partial<EmbeddingError>);
  });

  it("retries once on 503 and succeeds", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("Unavailable", { status: 503 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ data: [{ index: 0, embedding: [1, 0, 0, 0] }] }),
          { status: 200 }
        )
      );
    vi.stubGlobal("fetch", fetchMock);

    const vec = await embedText("retry me");
    expect(vec).toEqual([1, 0, 0, 0]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("throws EMBEDDING_TIMEOUT on timeout", async () => {
    process.env.EMBEDDING_TIMEOUT_MS = "25";
    const fetchMock = vi.fn().mockImplementation(
      (_url: string, init?: RequestInit) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        })
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(embedText("slow")).rejects.toMatchObject({
      code: "EMBEDDING_TIMEOUT",
    } satisfies Partial<EmbeddingError>);
  });
});
