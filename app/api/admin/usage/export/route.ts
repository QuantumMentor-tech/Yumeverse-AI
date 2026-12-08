import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { getStaffContext } from "@/lib/admin/auth";

export async function GET() {
  const staff = await getStaffContext({ adminOnly: true });
  if (!staff) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const admin = createAdminClient();
  const { data } = await admin
    .from("daily_totals")
    .select(
      "usage_date, total_cost_usd, total_messages, active_users, error_count, p50_latency_ms, p95_latency_ms, mode_at_close"
    )
    .order("usage_date", { ascending: false })
    .limit(90);

  const header =
    "usage_date,total_cost_usd,total_messages,active_users,error_count,p50_latency_ms,p95_latency_ms,mode_at_close";
  const rows = (data ?? []).map((r) =>
    [
      r.usage_date,
      r.total_cost_usd,
      r.total_messages,
      r.active_users,
      r.error_count,
      r.p50_latency_ms,
      r.p95_latency_ms,
      r.mode_at_close,
    ].join(",")
  );

  const csv = [header, ...rows].join("\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="yumeverse-daily-totals.csv"',
    },
  });
}
