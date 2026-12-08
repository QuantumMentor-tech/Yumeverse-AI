import type { MetadataRoute } from "next";
import { DARK_THEME_TOKENS } from "@/lib/theme";

export default function manifest(): MetadataRoute.Manifest {
  const appName = process.env.NEXT_PUBLIC_APP_NAME || "Yumeverse";
  return {
    name: appName,
    short_name: appName,
    description: "Free AI character chat and roleplay (18+).",
    start_url: "/",
    display: "standalone",
    background_color: DARK_THEME_TOKENS.bg,
    theme_color: DARK_THEME_TOKENS.bg,
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icons/icon-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
