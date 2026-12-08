import { recordUsageEvent } from "@/lib/usage/cost";

export type EmbeddingErrorCode =
  | "EMBEDDING_TIMEOUT"
  | "EMBEDDING_RATE_LIMITED"
  | "EMBEDDING_UNAVAILABLE"
  | "EMBEDDING_DIM_MISMATCH"
  | "EMBEDDING_BAD_REQUEST";

export class EmbeddingError extends Error {
  readonly code: EmbeddingErrorCode;

  constructor(code: EmbeddingErrorCode, message: string) {
    super(message);
    this.name = "EmbeddingError";
    this.code = code;
  }
}

export interface EmbeddingConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  dim: number;
  timeoutMs: number;
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

export function getEmbeddingConfig(): EmbeddingConfig {
  return {
    baseUrl: (process.env.EMBEDDING_BASE_URL ?? "").replace(/\/+$/, ""),
    apiKey: process.env.EMBEDDING_API_KEY ?? "",
    model: process.env.EMBEDDING_MODEL ?? "",
    dim: parsePositiveInt(process.env.EMBEDDING_DIM, 1024),
    timeoutMs: parsePositiveInt(process.env.EMBEDDING_TIMEOUT_MS, 3000),
  };
}

export function normalizeEmbeddingText(text: string): string {
  return text.trim().replace(/\s+/g, " ").slice(0, 2000);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    const va = a[i] ?? 0;
    const vb = b[i] ?? 0;
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    function onAbort() {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export async function embedBatch(
  texts: string[],
  signal?: AbortSignal
): Promise<number[][]> {
  if (texts.length === 0) return [];

  const config = getEmbeddingConfig();
  if (!config.baseUrl || !config.model) {
    throw new EmbeddingError(
      "EMBEDDING_UNAVAILABLE",
      "Embedding service is not configured."
    );
  }

  const normalizedInputs = texts.map(normalizeEmbeddingText);
  const endpoint = `${config.baseUrl}/embeddings`;
  const maxAttempts = 2; // 1 initial + 1 retry on 429/5xx

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const timeoutController = new AbortController();
    let timedOut = false;
    const timeoutId = setTimeout(() => {
      timedOut = true;
      timeoutController.abort();
    }, config.timeoutMs);

    const onExternalAbort = () => timeoutController.abort();
    signal?.addEventListener("abort", onExternalAbort, { once: true });

    const cleanup = () => {
      clearTimeout(timeoutId);
      signal?.removeEventListener("abort", onExternalAbort);
    };

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (config.apiKey) {
        headers.Authorization = `Bearer ${config.apiKey}`;
      }

      const response = await fetch(endpoint, {
        method: "POST",
        headers,
        signal: timeoutController.signal,
        body: JSON.stringify({
          model: config.model,
          input: normalizedInputs,
        }),
      });

      if (!response.ok) {
        cleanup();
        if (
          (response.status === 429 || response.status >= 500) &&
          attempt < maxAttempts - 1
        ) {
          await sleep(400, signal);
          continue;
        }
        if (response.status === 429) {
          throw new EmbeddingError(
            "EMBEDDING_RATE_LIMITED",
            "Embedding service rate limited."
          );
        }
        if (response.status >= 400 && response.status < 500) {
          throw new EmbeddingError(
            "EMBEDDING_BAD_REQUEST",
            "Invalid embedding request."
          );
        }
        throw new EmbeddingError(
          "EMBEDDING_UNAVAILABLE",
          "Embedding service unavailable."
        );
      }

      const json = (await response.json()) as {
        data?: Array<{ index?: number; embedding?: number[] }>;
      };
      cleanup();

      const rows = [...(json.data ?? [])].sort(
        (a, b) => (a.index ?? 0) - (b.index ?? 0)
      );

      if (rows.length !== normalizedInputs.length) {
        throw new EmbeddingError(
          "EMBEDDING_UNAVAILABLE",
          "Unexpected embedding response length."
        );
      }

      const vectors = rows.map((row) => {
        const vec = row.embedding;
        if (!Array.isArray(vec) || vec.length !== config.dim) {
          throw new EmbeddingError(
            "EMBEDDING_DIM_MISMATCH",
            `Expected embedding dimension ${config.dim}, received ${Array.isArray(vec) ? vec.length : 0}.`
          );
        }
        return vec;
      });

      const approxTokens = normalizedInputs.reduce(
        (sum, t) => sum + Math.ceil(t.length / 3.5),
        0
      );
      void recordUsageEvent({
        userId: null,
        kind: "embedding",
        model: config.model,
        inputTokens: 0,
        outputTokens: 0,
        embeddingTokens: approxTokens,
        latencyMs: 0,
        status: "ok",
        estimated: true,
      });

      return vectors;
    } catch (err) {
      cleanup();
      if (err instanceof EmbeddingError) throw err;
      if (signal?.aborted) throw err;
      if (timedOut) {
        throw new EmbeddingError(
          "EMBEDDING_TIMEOUT",
          "Embedding request timed out."
        );
      }
      if (attempt < maxAttempts - 1) {
        await sleep(400, signal);
        continue;
      }
      throw new EmbeddingError(
        "EMBEDDING_UNAVAILABLE",
        "Unable to reach embedding service."
      );
    }
  }

  throw new EmbeddingError(
    "EMBEDDING_UNAVAILABLE",
    "Embedding service unavailable."
  );
}

export async function embedText(
  text: string,
  signal?: AbortSignal
): Promise<number[]> {
  const [vector] = await embedBatch([text], signal);
  if (!vector) {
    throw new EmbeddingError(
      "EMBEDDING_UNAVAILABLE",
      "No embedding returned."
    );
  }
  return vector;
}
