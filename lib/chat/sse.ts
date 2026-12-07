import { LlmError } from "@/lib/llm/errors";
import { streamChat } from "@/lib/llm/client";
import type { LlmMessage } from "@/lib/llm/types";
import {
  OUTPUT_CHECK_INTERVAL_CHARS,
  checkOutput,
} from "@/lib/safety/checkOutput";

export type ChatSseEvent =
  | { type: "start"; turnId: string }
  | { type: "token"; text: string }
  | { type: "done"; messageId: string }
  | { type: "error"; code: string; message: string }
  | {
      type: "safety";
      category: string;
      message: string;
      resources?: unknown[];
    };

export function encodeSseEvent(event: ChatSseEvent): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(event)}\n\n`);
}

export function createSseResponse(
  handler: (
    send: (event: ChatSseEvent) => void,
    signal: AbortSignal
  ) => Promise<void>,
  signal: AbortSignal
): Response {
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: ChatSseEvent) => {
        try {
          controller.enqueue(encodeSseEvent(event));
        } catch {
          // Stream already closed
        }
      };

      try {
        await handler(send, signal);
      } catch (err) {
        if (err instanceof LlmError) {
          send({ type: "error", code: err.code, message: err.message });
        } else if (!signal.aborted) {
          send({
            type: "error",
            code: "STREAM_ERROR",
            message: "Unable to complete response. Please try again.",
          });
        }
      } finally {
        try {
          controller.close();
        } catch {
          // Already closed
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}

export async function streamWithOutputSafety(params: {
  messages: LlmMessage[];
  signal: AbortSignal;
  onToken: (delta: string) => void;
}): Promise<{
  text: string;
  aborted: boolean;
  safetyTripped: boolean;
}> {
  const abortController = new AbortController();
  const onParentAbort = () => abortController.abort();
  params.signal.addEventListener("abort", onParentAbort, { once: true });

  let accumulated = "";
  let lastCheckedLength = 0;
  let safetyTripped = false;

  try {
    for await (const delta of streamChat({
      messages: params.messages,
      signal: abortController.signal,
    })) {
      if (params.signal.aborted) {
        return { text: accumulated, aborted: true, safetyTripped: false };
      }

      accumulated += delta;

      if (accumulated.length - lastCheckedLength >= OUTPUT_CHECK_INTERVAL_CHARS) {
        lastCheckedLength = accumulated.length;
        const check = checkOutput(accumulated);
        if (!check.allowed) {
          safetyTripped = true;
          abortController.abort();
          return {
            text: check.fallback ?? "",
            aborted: false,
            safetyTripped: true,
          };
        }
      }

      params.onToken(delta);
    }

    if (params.signal.aborted) {
      return { text: accumulated, aborted: true, safetyTripped: false };
    }

    const finalCheck = checkOutput(accumulated);
    if (!finalCheck.allowed) {
      return {
        text: finalCheck.fallback ?? "",
        aborted: false,
        safetyTripped: true,
      };
    }

    return { text: accumulated, aborted: false, safetyTripped };
  } finally {
    params.signal.removeEventListener("abort", onParentAbort);
  }
}
