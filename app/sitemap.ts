import type { MetadataRoute } from "next";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (process.env.SITE_NOINDEX !== "false") {
    return [];
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const staticRoutes = [
    "",
    "/help",
    "/terms",
    "/privacy",
    "/content-policy",
    "/acceptable-use",
    "/cookies",
    "/dmca",
  ].map((route) => ({
    url: `${siteUrl}${route}`,
    lastModified: new Date(),
  }));

  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return staticRoutes;
  }

  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("characters")
      .select("id, updated_at")
      .eq("is_public", true)
      .eq("content_rating", "general")
      .is("deleted_at", null)
      .order("chat_count", { ascending: false })
      .limit(500);

    const charEntries = (data ?? []).map((c) => ({
      url: `${siteUrl}/character/${c.id}`,
      lastModified: c.updated_at ? new Date(c.updated_at) : new Date(),
    }));

    return [...staticRoutes, ...charEntries];
  } catch {
    return staticRoutes;
  }
}
