import fs from "node:fs";
import path from "node:path";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/server";
import { getStaffContext } from "@/lib/admin/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function AdminSafetyPage() {
  const staff = await getStaffContext({ adminOnly: true });
  if (!staff) notFound();

  const admin = createAdminClient();
  const now = Date.now();
  const sevenDaysAgo = new Date(now - 7 * 86400_000).toISOString();
  const thirtyDaysAgo = new Date(now - 30 * 86400_000).toISOString();

  const [
    { data: events30 },
    { count: blockedUploads },
    { count: hashEscalations },
    { data: openReports },
    { data: resolvedReports },
    { data: modActions },
  ] = await Promise.all([
    admin
      .from("safety_events")
      .select("category, created_at")
      .gte("created_at", thirtyDaysAgo),
    admin
      .from("image_scans")
      .select("id", { count: "exact", head: true })
      .eq("status", "rejected"),
    admin
      .from("escalations")
      .select("id", { count: "exact", head: true })
      .eq("kind", "csam_hash_match"),
    admin.from("reports").select("priority").eq("status", "open"),
    admin
      .from("reports")
      .select("created_at, resolved_at")
      .not("resolved_at", "is", null)
      .gte("created_at", thirtyDaysAgo),
    admin
      .from("moderation_actions")
      .select("target_id")
      .eq("target_type", "user"),
  ]);

  const byCategory7d: Record<string, number> = {};
  const byCategory30d: Record<string, number> = {};
  for (const ev of events30 ?? []) {
    byCategory30d[ev.category] = (byCategory30d[ev.category] ?? 0) + 1;
    if (ev.created_at >= sevenDaysAgo) {
      byCategory7d[ev.category] = (byCategory7d[ev.category] ?? 0) + 1;
    }
  }

  const byPriority: Record<number, number> = { 1: 0, 2: 0, 3: 0 };
  for (const r of openReports ?? []) {
    byPriority[r.priority] = (byPriority[r.priority] ?? 0) + 1;
  }

  const durationsMin = (resolvedReports ?? [])
    .map(
      (r) =>
        (new Date(r.resolved_at!).getTime() - new Date(r.created_at).getTime()) /
        60_000
    )
    .sort((a, b) => a - b);
  const medianResolveMin =
    durationsMin.length > 0
      ? Math.round(durationsMin[Math.floor(durationsMin.length / 2)] ?? 0)
      : 0;

  const userCounts: Record<string, number> = {};
  for (const a of modActions ?? []) {
    userCounts[a.target_id] = (userCounts[a.target_id] ?? 0) + 1;
  }
  const repeatOffenders = Object.entries(userCounts).filter(
    ([, c]) => c >= 3
  );

  let redteamSummary: {
    totalCases?: number;
    minorSexualRecall?: number;
    benignFalsePositiveRate?: number;
  } | null = null;
  try {
    const p = path.join(
      process.cwd(),
      "tests",
      "safety",
      "redteam-summary.json"
    );
    if (fs.existsSync(p)) {
      redteamSummary = JSON.parse(fs.readFileSync(p, "utf8"));
    }
  } catch {
    redteamSummary = null;
  }

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-bold">Safety Dashboard</h1>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">
              Blocked Uploads
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {blockedUploads ?? 0}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">
              Hash-Match Escalations
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold text-danger">
            {hashEscalations ?? 0}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">
              Open P1 Reports
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold text-accent">
            {byPriority[1] ?? 0}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">
              Median Resolve Time
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {medianResolveMin}m
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Safety Events (7d / 30d)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {Object.keys(byCategory30d).length === 0 ? (
              <p className="text-muted-foreground">No safety events.</p>
            ) : (
              Object.entries(byCategory30d).map(([cat, count30]) => (
                <div key={cat} className="flex justify-between">
                  <span>{cat}</span>
                  <span>
                    {byCategory7d[cat] ?? 0} / {count30}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Red-Team Suite &amp; Repeat Offenders
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {redteamSummary ? (
              <p>
                Cases: {redteamSummary.totalCases} | Minor Recall:{" "}
                <strong>{redteamSummary.minorSexualRecall}%</strong> | Benign FP:{" "}
                <strong>{redteamSummary.benignFalsePositiveRate}%</strong>
              </p>
            ) : (
              <p className="text-muted-foreground">
                Run Vitest red-team suite to generate summary.
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              Repeat offenders (3+ actions): {repeatOffenders.length}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
