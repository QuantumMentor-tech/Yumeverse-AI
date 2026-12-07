export type LlmErrorCode =
  | "LLM_TIMEOUT"
  | "LLM_RATE_LIMITED"
  | "LLM_UNAVAILABLE"
  | "LLM_BAD_REQUEST";

export class LlmError extends Error {
  readonly code: LlmErrorCode;
  readonly status: number;

  constructor(code: LlmErrorCode, message: string, status: number = 502) {
    super(message);
    this.name = "LlmError";
    this.code = code;
    this.status = status;
  }
}

export function mapStatusToLlmError(status: number): LlmError {
  if (status === 429) {
    return new LlmError(
      "LLM_RATE_LIMITED",
      "The AI service is busy right now. Please try again shortly.",
      429
    );
  }
  if (status >= 400 && status < 500) {
    return new LlmError(
      "LLM_BAD_REQUEST",
      "Unable to process this request with the AI service.",
      400
    );
  }
  return new LlmError(
    "LLM_UNAVAILABLE",
    "The AI service is temporarily unavailable. Please try again.",
    503
  );
}
