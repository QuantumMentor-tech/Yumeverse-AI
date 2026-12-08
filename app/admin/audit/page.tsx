import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/server";
import { getStaffContext } from "@/lib/admin/auth";

export const dynamic = "force-dynamic";

export default async function AdminAuditPage() {
  const staff = await getStaffContext({ adminOnly: true });
  if (!staff) notFound();

  const admin = createAdminClient();
  const { data } = await admin
    .from("audit_log")
    .select("id, actor_id, action, target_type, target_id, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-bold">Audit Log (Append-Only)</h1>
      <div className="space-y-2">
        {(data ?? []).map((row) => (
          <div
            key={row.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-border bg-surface p-3 text-xs"
          >
            <span>
              <strong>{row.action}</strong> on {row.target_type} ({row.target_id})
            </span>
            <span className="text-muted-foreground">
              {new Date(row.created_at).toLocaleString()}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
