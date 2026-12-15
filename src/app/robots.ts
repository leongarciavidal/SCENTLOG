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
        // Any pair of fragrances is a URL: endless, and the page is noindex anyway.
        "/*/compare",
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
