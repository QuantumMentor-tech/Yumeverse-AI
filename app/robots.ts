import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const noindex = process.env.SITE_NOINDEX !== "false";

  if (noindex) {
    return {
      rules: [
        {
          userAgent: "*",
          disallow: "/",
        },
      ],
    };
  }

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/character/", "/help", "/terms", "/privacy", "/content-policy", "/acceptable-use", "/cookies", "/dmca"],
        disallow: [
          "/admin",
          "/api",
          "/settings",
          "/chat",
          "/create",
          "/my-characters",
          "/profile",
          "/login",
          "/signup",
          "/onboarding",
          "/accept-legal",
          "/appeals",
          "/account-restricted",
          "/maintenance",
          "/offline",
          "/logout",
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
