import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/server";
import { getStaffContext } from "@/lib/admin/auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const staff = await getStaffContext({ adminOnly: true });
  if (!staff) notFound();

  const admin = createAdminClient();
  const { data } = await admin
    .from("profiles")
    .select("id, display_name, role, status, created_at")
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-bold">Users</h1>
      <div className="space-y-2">
        {(data ?? []).map((u) => (
          <div
            key={u.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-surface p-3"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium">
                {u.display_name || "Unnamed"}
              </span>
              <Badge variant="default">{u.role}</Badge>
              <Badge
                variant={u.status === "active" ? "outline" : "accent"}
              >
                {u.status}
              </Badge>
            </div>
            <Button asChild size="sm" variant="secondary">
              <Link href={`/admin/users/${u.id}`}>Manage</Link>
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
