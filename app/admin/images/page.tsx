import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/server";
import { getStaffContext } from "@/lib/admin/auth";
import {
  AdminImagesQueue,
  type ImageScanRow,
} from "@/components/features/admin-images-queue";

export const dynamic = "force-dynamic";

export default async function AdminImagesPage() {
  const staff = await getStaffContext();
  if (!staff) notFound();

  const admin = createAdminClient();
  const { data: scans } = await admin
    .from("image_scans")
    .select("id, owner_id, storage_path, status, provider, categories, created_at")
    .eq("status", "needs_review")
    .order("created_at", { ascending: true })
    .limit(30);

  // Also check if any scan has an associated csam_hash_match escalation; NEVER render hash-match images
  const { data: hashEscalations } = await admin
    .from("escalations")
    .select("reference_id")
    .eq("kind", "csam_hash_match");

  const blockedScanIds = new Set(
    (hashEscalations ?? []).map((e) => e.reference_id)
  );

  const enriched: ImageScanRow[] = await Promise.all(
    (scans ?? []).map(async (s) => {
      if (blockedScanIds.has(s.id)) {
        return { ...s, signedUrl: null };
      }
      const { data: signed } = await admin.storage
        .from("avatars-pending")
        .createSignedUrl(s.storage_path, 300);

      return {
        ...s,
        categories: (s.categories ?? {}) as Record<string, boolean>,
        signedUrl: signed?.signedUrl ?? null,
      };
    })
  );

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-bold">Image Review Queue</h1>
      <AdminImagesQueue initialScans={enriched} />
    </div>
  );
}
