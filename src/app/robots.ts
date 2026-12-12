import type { MetadataRoute } from "next";

import { siteUrl } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/api/og/"],
      // Private or personal pages have no value in search results.
      disallow: [
        "/api/",
        "/auth/",
        "/*/settings",
        "/*/feed",
        "/*/notifications",
        "/*/wrapped",
        "/*/login",
        "/*/signup",
        "/*/forgot-password",
        "/*/reset-password",
        "/*/lists/new",
        "/*/lists/*/edit",
        "/*/admin",
      ],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
