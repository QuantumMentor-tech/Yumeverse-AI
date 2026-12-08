import { LlmError, mapStatusToLlmError } from "@/lib/llm/errors";
import { parseSseStream } from "@/lib/llm/stream";
import { getLlmConfig, type StreamChatOptions } from "@/lib/llm/types";
import { llmCircuitBreaker } from "@/lib/usage/budget";

const RETRY_DELAYS_MS = [500, 1500] as const;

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

function isAbortError(err: unknown): boolean {
  return (
    err instanceof Error &&
    (err.name === "AbortError" || err.name === "TimeoutError")
  );
}

function shouldRetryStatus(status: number): boolean {
  return status === 429 || status >= 500;
}

async function fetchWithRetry(
  options: StreamChatOptions & { stream: boolean }
): Promise<{ response: Response; cleanup: () => void }> {
  const config = getLlmConfig();
  if (!config.baseUrl || !config.model) {
    throw new LlmError(
      "LLM_UNAVAILABLE",
      "LLM service is not configured.",
      503
    );
  }

  if (!llmCircuitBreaker.canExecute()) {
    throw new LlmError(
      "LLM_UNAVAILABLE",
      "The AI model is temporarily busy. Please try again shortly.",
      503
    );
  }

  const endpoint = `${config.baseUrl}/chat/completions`;
  const maxAttempts = RETRY_DELAYS_MS.length + 1;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const timeoutController = new AbortController();
    let timedOut = false;

    const timeoutId = setTimeout(() => {
      timedOut = true;
      timeoutController.abort();
    }, config.requestTimeoutMs);

    const onExternalAbort = () => timeoutController.abort();
    options.signal?.addEventListener("abort", onExternalAbort, { once: true });

    const cleanup = () => {
      clearTimeout(timeoutId);
      options.signal?.removeEventListener("abort", onExternalAbort);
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
          messages: options.messages,
          stream: options.stream,
          temperature: options.temperature ?? config.temperature,
          top_p: config.topP,
          max_tokens: options.maxTokens ?? config.maxOutputTokens,
        }),
      });

      if (response.ok) {
        llmCircuitBreaker.recordSuccess();
        return { response, cleanup };
      }

      cleanup();

      if (!shouldRetryStatus(response.status) || attempt === maxAttempts - 1) {
        if (response.status >= 500) llmCircuitBreaker.recordFailure();
        throw mapStatusToLlmError(response.status);
      }

      await sleep(RETRY_DELAYS_MS[attempt] ?? 1500, options.signal);
    } catch (err) {
      cleanup();

      if (err instanceof LlmError) {
        throw err;
      }

      if (options.signal?.aborted) {
        throw err;
      }

      if (timedOut || isAbortError(err)) {
        if (attempt === maxAttempts - 1) {
          llmCircuitBreaker.recordFailure();
          throw new LlmError(
            "LLM_TIMEOUT",
            "The AI took too long to respond. Please try again.",
            504
          );
        }
        await sleep(RETRY_DELAYS_MS[attempt] ?? 1500, options.signal);
        continue;
      }

      if (attempt === maxAttempts - 1) {
        llmCircuitBreaker.recordFailure();
        throw new LlmError(
          "LLM_UNAVAILABLE",
          "Unable to reach the AI service. Please try again.",
          503
        );
      }

      await sleep(RETRY_DELAYS_MS[attempt] ?? 1500, options.signal);
    }
  }

  throw new LlmError(
    "LLM_UNAVAILABLE",
    "The AI service is temporarily unavailable.",
    503
  );
}

export async function* streamChat(
  options: StreamChatOptions
): AsyncGenerator<string> {
  const { response, cleanup } = await fetchWithRetry({
    ...options,
    stream: true,
  });

  try {
    if (!response.body) {
      throw new LlmError(
        "LLM_UNAVAILABLE",
        "Empty response from AI service.",
        503
      );
    }

    for await (const delta of parseSseStream(response.body, options.signal)) {
      yield delta;
    }
  } finally {
    cleanup();
  }
}

export async function completeChat(
  options: StreamChatOptions
): Promise<string> {
  const { response, cleanup } = await fetchWithRetry({
    ...options,
    stream: false,
  });

  try {
    const json = (await response.json()) as {
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    return (json.choices?.[0]?.message?.content ?? "").trim();
  } finally {
    cleanup();
  }
}
