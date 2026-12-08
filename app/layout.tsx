import type { Metadata } from "next";
import { Inter, Sora } from "next/font/google";
import { PwaRegistrar } from "@/components/features/pwa-registrar";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const sora = Sora({
  subsets: ["latin"],
  variable: "--font-sora",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
  ),
  title: "Yumeverse — Free AI Character Chat & Roleplay (18+)",
  description:
    "Chat and roleplay with AI characters for free. Adults only (18+).",
  manifest: "/manifest.webmanifest",
  openGraph: {
    type: "website",
    siteName: "Yumeverse",
    title: "Yumeverse — Free AI Character Chat & Roleplay (18+)",
    description:
      "Chat and roleplay with AI characters for free. Adults only (18+).",
  },
  twitter: {
    card: "summary_large_image",
    title: "Yumeverse — Free AI Character Chat & Roleplay (18+)",
    description:
      "Chat and roleplay with AI characters for free. Adults only (18+).",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const themeInitScript = `(function(){try{var m=document.cookie.match(/(?:^|; )yume_theme=([^;]+)/);var v=m?m[1]:"system";var c=v==="light"?"light":v==="dark"?"dark":"theme-system";document.documentElement.classList.remove("light","dark","theme-system");document.documentElement.classList.add(c);}catch(e){}})();`;

  return (
    <html
      lang="en"
      className={`${inter.variable} ${sora.variable} theme-system`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen bg-background font-sans text-foreground">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground focus:outline-none focus:ring-2 focus:ring-accent"
        >
          Skip to content
        </a>
        {children}
        <PwaRegistrar />
      </body>
    </html>
  );
}
