import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { streamChat } from "@/lib/llm/client";
import { LlmError } from "@/lib/llm/errors";

function makeSseStream(chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });
}

describe("LLM streaming client", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      LLM_BASE_URL: "https://mock-llm.local/v1",
      LLM_API_KEY: "test-key",
      LLM_MODEL: "test-model",
      LLM_REQUEST_TIMEOUT_MS: "200",
    };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("streams a normal SSE response and stops at [DONE]", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        makeSseStream([
          'data: {"choices":[{"delta":{"content":"Hello "}}]}\n\n',
          ": keepalive\n\n",
          'data: {"choices":[{"delta":{"content":"world!"}}]}\n\n',
          "data: [DONE]\n\n",
        ]),
        { status: 200 }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const tokens: string[] = [];
    for await (const delta of streamChat({
      messages: [{ role: "user", content: "Hi" }],
    })) {
      tokens.push(delta);
    }

    expect(tokens.join("")).toBe("Hello world!");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("handles chunks split across SSE line boundaries", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        makeSseStream([
          'data: {"choices":[{"del',
          'ta":{"content":"Split "}}]}\n\ndata: {"choi',
          'ces":[{"delta":{"content":"OK"}}]}\n\ndata: [DONE]\n\n',
        ]),
        { status: 200 }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const tokens: string[] = [];
    for await (const delta of streamChat({
      messages: [{ role: "user", content: "Hi" }],
    })) {
      tokens.push(delta);
    }

    expect(tokens.join("")).toBe("Split OK");
  });

  it("retries on 503 and succeeds on subsequent attempt", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("Service Unavailable", { status: 503 }))
      .mockResolvedValueOnce(
        new Response(
          makeSseStream([
            'data: {"choices":[{"delta":{"content":"Recovered"}}]}\n\n',
            "data: [DONE]\n\n",
          ]),
          { status: 200 }
        )
      );
    vi.stubGlobal("fetch", fetchMock);

    const tokens: string[] = [];
    for await (const delta of streamChat({
      messages: [{ role: "user", content: "Hi" }],
    })) {
      tokens.push(delta);
    }

    expect(tokens.join("")).toBe("Recovered");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("never retries on 400 and throws LLM_BAD_REQUEST", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response("Bad Request", { status: 400 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(async () => {
      for await (const _ of streamChat({
        messages: [{ role: "user", content: "Hi" }],
      })) {
        // consume
      }
    }).rejects.toMatchObject({
      code: "LLM_BAD_REQUEST",
    } satisfies Partial<LlmError>);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("maps request timeout to LLM_TIMEOUT", async () => {
    process.env.LLM_REQUEST_TIMEOUT_MS = "30";
    const fetchMock = vi.fn().mockImplementation(
      (_url: string, init?: RequestInit) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        })
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(async () => {
      for await (const _ of streamChat({
        messages: [{ role: "user", content: "Hi" }],
      })) {
        // consume
      }
    }).rejects.toMatchObject({
      code: "LLM_TIMEOUT",
    } satisfies Partial<LlmError>);
  });

  it("honors external AbortSignal immediately without retrying", async () => {
    const controller = new AbortController();
    const fetchMock = vi.fn().mockImplementation(
      (_url: string, init?: RequestInit) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        })
    );
    vi.stubGlobal("fetch", fetchMock);

    setTimeout(() => controller.abort(), 15);

    await expect(async () => {
      for await (const _ of streamChat({
        messages: [{ role: "user", content: "Hi" }],
        signal: controller.signal,
      })) {
        // consume
      }
    }).rejects.toThrow();

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
