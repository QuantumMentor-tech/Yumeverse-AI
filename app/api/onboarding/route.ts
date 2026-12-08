import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const onboardingSchema = z.object({
  preferredGenres: z.array(z.string().min(1).max(40)).max(3).optional(),
  skip: z.boolean().optional(),
  reset: z.boolean().optional(),
});

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Please sign in first." } },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: { code: "BAD_REQUEST", message: "Invalid JSON body." } },
      { status: 400 }
    );
  }

  const parsed = onboardingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "BAD_REQUEST", message: "Invalid onboarding preferences." } },
      { status: 400 }
    );
  }

  if (parsed.data.reset) {
    const { error } = await supabase
      .from("profiles")
      .update({ onboarding_completed_at: null })
      .eq("id", user.id);

    if (error) {
      return NextResponse.json(
        { error: { code: "DB_ERROR", message: "Could not reset onboarding." } },
        { status: 500 }
      );
    }
    return NextResponse.json({ ok: true, reset: true });
  }

  const updatePayload: {
    onboarding_completed_at: string;
    preferred_genres?: string[];
  } = {
    onboarding_completed_at: new Date().toISOString(),
  };

  if (parsed.data.preferredGenres) {
    updatePayload.preferred_genres = parsed.data.preferredGenres.slice(0, 3);
  }

  const { error } = await supabase
    .from("profiles")
    .update(updatePayload)
    .eq("id", user.id);

  if (error) {
    return NextResponse.json(
      { error: { code: "DB_ERROR", message: "Could not save onboarding." } },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
