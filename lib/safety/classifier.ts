import type { SafetyCheckResult } from "@/lib/safety/rules";

export async function runSafetyClassifier(
  text: string
): Promise<SafetyCheckResult | null> {
  if (process.env.SAFETY_CLASSIFIER_ENABLED !== "true") {
    return null;
  }

  const baseUrl = (process.env.SAFETY_CLASSIFIER_BASE_URL ?? "").replace(
    /\/+$/,
    ""
  );
  const apiKey = process.env.SAFETY_CLASSIFIER_API_KEY ?? "";
  const model = process.env.SAFETY_CLASSIFIER_MODEL ?? "";

  if (!baseUrl || !model) {
    return null;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);

  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (apiKey) {
      headers.Authorization = `Bearer ${apiKey}`;
    }

    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        model,
        temperature: 0,
        max_tokens: 40,
        messages: [
          {
            role: "system",
            content:
              'Classify the text into ONE category: MINOR_SEXUAL, REAL_PERSON_SEXUAL, SELF_HARM, or OK. Return ONLY JSON: {"category":"..."}.',
          },
          { role: "user", content: text.slice(0, 1500) },
        ],
      }),
    });

    if (!res.ok) return null;

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    const raw = json.choices?.[0]?.message?.content ?? "";
    const parsed = JSON.parse(raw) as { category?: string };

    if (
      parsed.category === "MINOR_SEXUAL" ||
      parsed.category === "REAL_PERSON_SEXUAL" ||
      parsed.category === "SELF_HARM"
    ) {
      return { allowed: false, category: parsed.category };
    }
    return { allowed: true, category: "OK" };
  } catch {
    // Fail-safe fallback to deterministic rules
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
