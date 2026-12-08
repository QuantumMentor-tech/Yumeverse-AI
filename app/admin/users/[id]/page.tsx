import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/server";
import { getStaffContext } from "@/lib/admin/auth";
import { AdminCaseActions } from "@/components/features/admin-case-actions";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function AdminUserDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const staff = await getStaffContext({ adminOnly: true });
  if (!staff) notFound();

  const admin = createAdminClient();
  const [{ data: profile }, { data: actions }] = await Promise.all([
    admin
      .from("profiles")
      .select("id, display_name, role, status, status_reason, status_until, created_at")
      .eq("id", params.id)
      .maybeSingle(),
    admin
      .from("moderation_actions")
      .select("id, action, reason, created_at")
      .eq("target_type", "user")
      .eq("target_id", params.id)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  if (!profile) notFound();

  return (
    <div className="space-y-6">
      <Link
        href="/admin/users"
        className="text-sm text-muted-foreground hover:text-foreground"
      >
        ← Back to users
      </Link>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <CardTitle>{profile.display_name || "Unnamed"}</CardTitle>
            <Badge variant="default">{profile.role}</Badge>
            <Badge variant="outline">{profile.status}</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>User ID: {profile.id}</p>
          {profile.status_reason && <p>Reason: {profile.status_reason}</p>}
          {profile.status_until && (
            <p>Until: {new Date(profile.status_until).toLocaleString()}</p>
          )}
        </CardContent>
      </Card>

      <AdminCaseActions
        reportId=""
        targetType="user"
        targetId={profile.id}
        isAdmin={true}
      />

      {(actions ?? []).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Action History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {(actions ?? []).map((a) => (
              <div
                key={a.id}
                className="flex justify-between border-b border-border pb-2"
              >
                <span>
                  <strong>{a.action}</strong> — {a.reason}
                </span>
                <span className="text-muted-foreground">
                  {new Date(a.created_at).toLocaleString()}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
