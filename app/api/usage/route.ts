import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/error";
import { getContentPolicy } from "@/lib/safety/policy";
import { getUserUsageSummary } from "@/lib/usage/quota";
import { getServiceMode } from "@/lib/usage/budget";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return apiError(401, "UNAUTHORIZED", "Please log in to view usage.");
  }

  const [policy, serviceMode] = await Promise.all([
    getContentPolicy(user.id),
    getServiceMode(),
  ]);

  const summary = await getUserUsageSummary(user.id, policy.role);

  return NextResponse.json(
    {
      ...summary,
      serviceMode,
    },
    {
      headers: {
        "Cache-Control": "private, max-age=10",
      },
    }
  );
}
