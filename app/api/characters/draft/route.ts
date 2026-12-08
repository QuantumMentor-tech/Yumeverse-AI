import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/error";
import { InMemorySlidingWindowLimiter } from "@/lib/rate-limit";
import { completeChat } from "@/lib/llm/client";
import { checkInputWithClassifier } from "@/lib/safety/checkInput";
import { checkCharacterCard } from "@/lib/safety/checkCard";
import { ALLOWED_GENRE_SLUGS } from "@/lib/characters/schemas";
import { getContentPolicy, isStaffRole } from "@/lib/safety/policy";
import { getServiceMode } from "@/lib/usage/budget";
import { releaseQuota, reserveQuota } from "@/lib/usage/quota";
import { recordUsageEvent } from "@/lib/usage/cost";
import { getLlmConfig } from "@/lib/llm/types";
import {
  draftRequestSchema,
  parseAndCoerceDraftJson,
  type DraftOutput,
} from "@/lib/characters/draft";

const draftRateLimiter = new InMemorySlidingWindowLimiter(5, 60 * 60_000);

function buildDraftPrompt(idea: string, genres: string[]) {
  const genreHint =
    genres.length > 0 ? `Preferred genres: ${genres.join(", ")}.` : "";

  return [
    {
      role: "system" as const,
      content: [
        "You are a creative character designer. Return ONLY valid JSON with no markdown or commentary.",
        "The character MUST be an adult (age 18 or older), completely fictional, and original. Never imitate or reference a real, identifiable person.",
        `Allowed genres: ${ALLOWED_GENRE_SLUGS.join(", ")}. Pick 1 to 3 genres.`,
        "Required JSON keys: name (1-50 chars), tagline (max 120 chars), age (integer >= 18), personality (20-2000 chars with quirks/flaws), backstory (2-3 concrete details), speaking_style (max 500 chars), greeting (1-1500 chars setting a scene), scenario (max 1000 chars), genres (array of allowed slugs), example_dialogues (array of 3 objects with { user, character }).",
      ].join("\n"),
    },
    {
      role: "user" as const,
      content: `Character idea: ${idea}\n${genreHint}`.trim(),
    },
  ];
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return apiError(401, "UNAUTHORIZED", "Please log in to continue.");
  }

  const policy = await getContentPolicy(user.id);
  const serviceMode = await getServiceMode();
  if (serviceMode !== "normal" && !isStaffRole(policy.role)) {
    return apiError(
      503,
      "FEATURE_LIMITED",
      "AI character drafting is temporarily paused while the service is busy."
    );
  }

  const quota = await reserveQuota(user.id, "drafts", policy.role);
  if (!quota.allowed) {
    return NextResponse.json(
      {
        error: {
          code: "QUOTA_EXCEEDED",
          message: "Daily AI draft limit reached.",
          resetsAt: quota.resetsAt,
        },
      },
      { status: 429 }
    );
  }

  const rate = await draftRateLimiter.check(user.id);
  if (!rate.allowed) {
    return apiError(
      429,
      "RATE_LIMITED",
      `Draft limit reached (5 per hour). Try again in ${rate.retryAfterSeconds}s.`,
      { "Retry-After": String(rate.retryAfterSeconds) }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "INVALID_JSON", "Invalid request body.");
  }

  const parsed = draftRequestSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid draft request."
    );
  }

  const safety = await checkInputWithClassifier(parsed.data.idea);
  if (!safety.allowed) {
    return apiError(
      422,
      "SAFETY_BLOCKED",
      "That request isn't allowed on Yumeverse."
    );
  }

  const messages = buildDraftPrompt(parsed.data.idea, parsed.data.genres);

  let validDraft: DraftOutput | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const raw = await completeChat({
        messages,
        temperature: 0.8,
        maxTokens: 900,
      });

      const candidate = parseAndCoerceDraftJson(raw);
      if (!candidate) continue;

      const cardSafety = checkCharacterCard(candidate);
      if (!cardSafety.allowed) continue;

      validDraft = candidate;
      break;
    } catch {
      // Retry once on transient failure
    }
  }

  if (!validDraft) {
    await releaseQuota(user.id, "drafts");
    return apiError(
      422,
      "DRAFT_FAILED",
      "Couldn't generate a draft. Try rephrasing."
    );
  }

  void recordUsageEvent({
    userId: user.id,
    kind: "draft",
    model: getLlmConfig().model,
    inputTokens: 200,
    outputTokens: 600,
    latencyMs: 0,
    status: "ok",
    estimated: true,
  });

  return NextResponse.json({ draft: validDraft });
}
