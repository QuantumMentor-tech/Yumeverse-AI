import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/server";
import { getStaffContext } from "@/lib/admin/auth";
import { getTodayCostUsd } from "@/lib/usage/cost";
import { getServiceMode, llmCircuitBreaker } from "@/lib/usage/budget";
import { getDefaultQuotaLimits, getUtcDateString } from "@/lib/usage/quota";
import { AdminUsageControls } from "@/components/features/admin-usage-controls";
import { AdminKillSwitchesPanel } from "@/components/features/admin-kill-switches";
import { getKillSwitches } from "@/lib/ops/kill-switches";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function AdminUsagePage() {
  const staff = await getStaffContext({ adminOnly: true });
  if (!staff) notFound();

  const admin = createAdminClient();
  const todayStr = getUtcDateString();
  const sevenDaysAgo = new Date(Date.now() - 7 * 86400_000)
    .toISOString()
    .slice(0, 10);

  const [todayCost, serviceMode, killSwitches, { data: dailyTotals }, { data: todayUsers }, { data: todayEvents }, { count: queuedJobs }] =
    await Promise.all([
      getTodayCostUsd(),
      getServiceMode(),
      getKillSwitches(),
      admin
        .from("daily_totals")
        .select("*")
        .order("usage_date", { ascending: true })
        .limit(30),
      admin
        .from("daily_usage")
        .select("user_id, cost_usd, messages, profiles(display_name)")
        .eq("usage_date", todayStr)
        .order("cost_usd", { ascending: false })
        .limit(20),
      admin
        .from("usage_events")
        .select("status, error_code, latency_ms")
        .gte("created_at", `${todayStr}T00:00:00Z`)
        .limit(2000),
      admin
        .from("memory_jobs")
        .select("id", { count: "exact", head: true })
        .eq("status", "pending"),
    ]);

  const { data: wauRows } = await admin
    .from("daily_usage")
    .select("user_id")
    .gte("usage_date", sevenDaysAgo);
  const wau = new Set((wauRows ?? []).map((r) => r.user_id)).size;

  const dailyBudget = Number(process.env.DAILY_BUDGET_USD ?? "5") || 5;
  const pct = Math.min(100, Math.round((todayCost / dailyBudget) * 100));

  // Linear hourly extrapolation for projection alert
  const now = new Date();
  const hoursElapsed = Math.max(
    0.25,
    now.getUTCHours() + now.getUTCMinutes() / 60
  );
  const projectedCost = (todayCost / hoursElapsed) * 24;

  const events = todayEvents ?? [];
  const latencies = events
    .map((e) => Number(e.latency_ms ?? 0))
    .sort((a, b) => a - b);
  const p50 =
    latencies.length > 0
      ? latencies[Math.floor(latencies.length * 0.5)] ?? 0
      : 0;
  const p95 =
    latencies.length > 0
      ? latencies[Math.floor(latencies.length * 0.95)] ?? 0
      : 0;
  const errorCount = events.filter((e) => e.status === "error").length;
  const errorRate =
    events.length > 0 ? ((errorCount / events.length) * 100).toFixed(1) : "0.0";

  // Simple 30-day inline SVG line chart points
  const chartPoints = (dailyTotals ?? []).map((d) => Number(d.total_cost_usd ?? 0));
  const maxChart = Math.max(1, ...chartPoints);
  const polyline = chartPoints
    .map((val, idx) => {
      const x =
        chartPoints.length > 1 ? (idx / (chartPoints.length - 1)) * 280 : 140;
      const y = 70 - (val / maxChart) * 60;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="font-heading text-2xl font-bold">
            Cost, Usage &amp; Health
          </h1>
          <Badge variant={serviceMode === "normal" ? "primary" : "accent"}>
            Mode: {serviceMode}
          </Badge>
        </div>

        <Button asChild size="sm" variant="secondary">
          <a href="/api/admin/usage/export">Export CSV</a>
        </Button>
      </div>

      {projectedCost > dailyBudget && (
        <div
          role="alert"
          className="rounded-card border border-warning/40 bg-warning/10 px-4 py-2.5 text-xs text-warning"
        >
          Projection alert: At today&apos;s pace (${projectedCost.toFixed(2)}/day),
          spend will exceed the ${dailyBudget.toFixed(2)} daily budget.
        </div>
      )}

      {/* Budget Progress */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Today&apos;s Spend: ${todayCost.toFixed(4)} / ${dailyBudget.toFixed(2)}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-3 w-full overflow-hidden rounded-chip bg-surface-2">
            <div
              className="h-full bg-brand-gradient transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
        </CardContent>
      </Card>

      {/* Key Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-xs text-muted-foreground">
              DAU / WAU
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xl font-bold">
            {(todayUsers ?? []).length} / {wau}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-xs text-muted-foreground">
              Latency p50 / p95
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xl font-bold">
            {p50}ms / {p95}ms
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-xs text-muted-foreground">
              Error Rate / Breaker
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xl font-bold">
            {errorRate}% / {llmCircuitBreaker.getState()}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-xs text-muted-foreground">
              Queued Memory Jobs
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xl font-bold">
            {queuedJobs ?? 0}
          </CardContent>
        </Card>
      </div>

      {/* 30-day Cost Chart (Inline SVG) */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">30-Day Cost Trend (USD)</CardTitle>
        </CardHeader>
        <CardContent>
          {chartPoints.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No daily_totals recorded yet.
            </p>
          ) : (
            <svg
              viewBox="0 0 280 80"
              className="h-24 w-full max-w-md"
              role="img"
              aria-label="30 day cost trend"
            >
              <polyline
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="text-primary"
                points={polyline}
              />
            </svg>
          )}
        </CardContent>
      </Card>

      <AdminUsageControls
        currentMode={serviceMode}
        defaultMessages={getDefaultQuotaLimits().messages}
      />

      {/* Top 20 Users by Cost Today */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Top Users by Cost Today</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {(todayUsers ?? []).length === 0 ? (
            <p className="text-muted-foreground">No usage recorded today.</p>
          ) : (
            (todayUsers ?? []).map((u) => {
              const prof = u.profiles as unknown as {
                display_name?: string;
              } | null;
              return (
                <div
                  key={u.user_id}
                  className="flex justify-between border-b border-border pb-1.5"
                >
                  <span>
                    {prof?.display_name || "User"} ({u.user_id})
                  </span>
                  <span>
                    {u.messages} msgs • ${Number(u.cost_usd).toFixed(4)}
                  </span>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      <AdminKillSwitchesPanel initialSwitches={killSwitches} />
    </div>
  );
}
