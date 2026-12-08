import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/server";
import { getStaffContext } from "@/lib/admin/auth";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function AdminEscalationsPage() {
  const staff = await getStaffContext({ adminOnly: true });
  if (!staff) notFound();

  const admin = createAdminClient();
  const [{ data: escalations }, { data: appeals }, { data: dmca }] =
    await Promise.all([
      admin
        .from("escalations")
        .select("id, kind, reference_type, reference_id, status, created_at")
        .order("created_at", { ascending: false })
        .limit(50),
      admin
        .from("appeals")
        .select("id, user_id, reason, status, created_at")
        .order("created_at", { ascending: false })
        .limit(50),
      admin
        .from("dmca_notices")
        .select("id, claimant_name, infringing_url, status, created_at")
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

  return (
    <div className="space-y-8">
      <h1 className="font-heading text-2xl font-bold">
        Escalations, Appeals &amp; DMCA
      </h1>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Safety Escalations</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {(escalations ?? []).length === 0 ? (
            <p className="text-muted-foreground">No escalations.</p>
          ) : (
            (escalations ?? []).map((e) => (
              <div
                key={e.id}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2"
              >
                <div className="flex items-center gap-2">
                  <Badge variant="accent">{e.kind}</Badge>
                  <Badge variant="outline">{e.status}</Badge>
                  <span className="text-xs text-muted-foreground">
                    {e.reference_type}: {e.reference_id}
                  </span>
                </div>
                <span className="text-xs text-muted-foreground">
                  {new Date(e.created_at).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Appeals</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {(appeals ?? []).length === 0 ? (
            <p className="text-muted-foreground">No appeals.</p>
          ) : (
            (appeals ?? []).map((a) => (
              <div
                key={a.id}
                className="border-b border-border pb-2 space-y-1"
              >
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{a.status}</Badge>
                  <span className="text-xs text-muted-foreground">
                    User: {a.user_id}
                  </span>
                </div>
                <p className="text-xs">{a.reason}</p>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">DMCA Notices</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {(dmca ?? []).length === 0 ? (
            <p className="text-muted-foreground">No DMCA notices.</p>
          ) : (
            (dmca ?? []).map((d) => (
              <div
                key={d.id}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2 text-xs"
              >
                <span>
                  <strong>{d.claimant_name}</strong> — {d.infringing_url}
                </span>
                <Badge variant="outline">{d.status}</Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
