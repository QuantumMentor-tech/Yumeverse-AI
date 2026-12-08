import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/server";
import { getStaffContext } from "@/lib/admin/auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function AdminCharactersPage() {
  const staff = await getStaffContext();
  if (!staff) notFound();

  const admin = createAdminClient();
  const { data } = await admin
    .from("characters")
    .select("id, name, moderation_status, content_rating, is_official, created_at")
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-bold">Characters</h1>
      <div className="space-y-2">
        {(data ?? []).map((c) => (
          <div
            key={c.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-surface p-3"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium">{c.name}</span>
              <Badge variant="default">{c.moderation_status}</Badge>
              <Badge variant="outline">{c.content_rating}</Badge>
              {c.is_official && <Badge variant="primary">Official</Badge>}
            </div>
            <Button asChild size="sm" variant="secondary">
              <Link href={`/character/${c.id}`}>View</Link>
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
