import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/server";
import { getStaffContext } from "@/lib/admin/auth";
import { AdminCaseActions } from "@/components/features/admin-case-actions";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function AdminReportDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const staff = await getStaffContext();
  if (!staff) notFound();

  const admin = createAdminClient();
  const { data: report } = await admin
    .from("reports")
    .select("*")
    .eq("id", params.id)
    .maybeSingle();

  if (!report) notFound();

  let targetSummary: string | null = null;
  let contextMessages: Array<{ id: string; role: string; content: string }> = [];

  if (report.target_type === "character") {
    const { data: char } = await admin
      .from("characters")
      .select("name, tagline, moderation_status")
      .eq("id", report.target_id)
      .maybeSingle();
    if (char) {
      targetSummary = `${char.name} (${char.moderation_status}) — ${char.tagline ?? ""}`;
    }
  } else if (report.target_type === "message") {
    const { data: msg } = await admin
      .from("messages")
      .select("id, conversation_id, role, content, created_at")
      .eq("id", report.target_id)
      .maybeSingle();

    if (msg) {
      const { data: nearby } = await admin
        .from("messages")
        .select("id, role, content")
        .eq("conversation_id", msg.conversation_id)
        .lte("created_at", msg.created_at)
        .order("created_at", { ascending: false })
        .limit(4);
      contextMessages = [...(nearby ?? [])].reverse();
    }
  }

  return (
    <div className="space-y-6">
      <Link
        href="/admin/reports"
        className="text-sm text-muted-foreground hover:text-foreground"
      >
        ← Back to reports
      </Link>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            {report.priority === 1 && <Badge variant="accent">P1 Urgent</Badge>}
            <Badge variant="default">{report.target_type}</Badge>
            <Badge variant="outline">{report.status}</Badge>
          </div>
          <CardTitle className="text-xl">Report Case</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p>
            <strong>Reason:</strong> {report.reason}
          </p>
          <p className="text-xs text-muted-foreground">
            Target ID: {report.target_id}
          </p>
          {targetSummary && (
            <div className="rounded-md border border-border bg-surface-2 p-3">
              {targetSummary}
            </div>
          )}
          {contextMessages.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase text-muted-foreground">
                Message + 3 prior context messages
              </p>
              {contextMessages.map((m) => (
                <div
                  key={m.id}
                  className="rounded-md border border-border bg-surface-2 p-2.5 text-xs"
                >
                  <strong>{m.role}:</strong> {m.content}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <AdminCaseActions
        reportId={report.id}
        targetType={report.target_type}
        targetId={report.target_id}
        isAdmin={staff.role === "admin"}
      />
    </div>
  );
}
