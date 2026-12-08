import { ImageResponse } from "next/og";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET(
  _req: Request,
  context: { params: { id: string } }
) {
  let title = "Yumeverse";
  let subtitle = "Free AI Character Chat & Roleplay (18+)";

  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from("characters")
        .select("name, tagline, is_public, content_rating, deleted_at")
        .eq("id", context.params.id)
        .maybeSingle();

      if (
        data &&
        data.is_public &&
        data.content_rating === "general" &&
        !data.deleted_at
      ) {
        title = data.name;
        subtitle = data.tagline || subtitle;
      }
    } catch {
      // Fallback to generic card
    }
  }

  const initial = title.charAt(0).toUpperCase() || "Y";

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px",
          background: "#0b0b12",
          color: "#f2f2fa",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "28px" }}>
          <div
            style={{
              width: "120px",
              height: "120px",
              borderRadius: "28px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "56px",
              fontWeight: 800,
              color: "#ffffff",
              background: "linear-gradient(135deg, #8b5cf6 0%, #f472b6 100%)",
            }}
          >
            {initial}
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: "24px", color: "#9a9ab5" }}>Yumeverse</div>
            <div style={{ fontSize: "54px", fontWeight: 700 }}>{title}</div>
          </div>
        </div>
        <div style={{ fontSize: "30px", color: "#9a9ab5" }}>{subtitle}</div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}
