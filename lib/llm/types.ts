export type LlmRole = "system" | "user" | "assistant";

export interface LlmMessage {
  role: LlmRole;
  content: string;
}

export interface StreamChatOptions {
  messages: LlmMessage[];
  signal?: AbortSignal;
  temperature?: number;
  maxTokens?: number;
}

export interface LlmConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  maxContextTokens: number;
  maxOutputTokens: number;
  temperature: number;
  topP: number;
  requestTimeoutMs: number;
}

function parseNumberEnv(
  raw: string | undefined,
  fallback: number
): number {
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function getLlmConfig(): LlmConfig {
  const baseUrl = (process.env.LLM_BASE_URL ?? "").replace(/\/+$/, "");
  const apiKey = process.env.LLM_API_KEY ?? "";
  const model = process.env.LLM_MODEL ?? "";

  return {
    baseUrl,
    apiKey,
    model,
    maxContextTokens: parseNumberEnv(
      process.env.LLM_MAX_CONTEXT_TOKENS,
      8192
    ),
    maxOutputTokens: parseNumberEnv(process.env.LLM_MAX_OUTPUT_TOKENS, 600),
    temperature: parseNumberEnv(process.env.LLM_TEMPERATURE, 0.9),
    topP: parseNumberEnv(process.env.LLM_TOP_P, 0.95),
    requestTimeoutMs: parseNumberEnv(
      process.env.LLM_REQUEST_TIMEOUT_MS,
      60000
    ),
  };
}
