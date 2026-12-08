import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/server";
import { getStaffContext } from "@/lib/admin/auth";
import {
  AdminReportsTable,
  type ReportRow,
} from "@/components/features/admin-reports-table";

export const dynamic = "force-dynamic";

export default async function AdminReportsPage() {
  const staff = await getStaffContext();
  if (!staff) notFound();

  const admin = createAdminClient();
  const { data } = await admin
    .from("reports")
    .select("id, target_type, target_id, reason, status, priority, created_at")
    .order("priority", { ascending: true })
    .order("created_at", { ascending: true })
    .limit(100);

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-bold">Moderation Reports</h1>
      <AdminReportsTable initialReports={(data ?? []) as ReportRow[]} />
    </div>
  );
}
