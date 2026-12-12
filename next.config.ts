import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/**
 * Security headers sent with every response.
 * - frame-ancestors / X-Frame-Options: the site cannot be embedded (clickjacking).
 * - nosniff: browsers must respect declared content types.
 * - Referrer-Policy: other sites only see our origin, never full URLs.
 * - Permissions-Policy: no camera, microphone or location access.
 * - HSTS (production only): browsers always use HTTPS.
 */
const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  },
  ...(process.env.NODE_ENV === "production"
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]
    : []),
];

/**
 * Canonical host of the site, from NEXT_PUBLIC_SITE_URL (e.g. "scentlog.app").
 * Once it is a custom domain, production requests that arrive on a
 * *.vercel.app address are permanently redirected to it, so search engines
 * only index one version of each page. Preview deployments (VERCEL_ENV
 * "preview") and local development are never redirected, and nothing happens
 * while the site URL is itself a vercel.app address (no redirect loop).
 */
function canonicalHost(): string | null {
  try {
    return new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "").host || null;
  } catch {
    return null;
  }
}
const siteHost = canonicalHost();
const redirectVercelHosts =
  process.env.VERCEL_ENV === "production" &&
  siteHost !== null &&
  !siteHost.endsWith(".vercel.app") &&
  !siteHost.startsWith("localhost");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    serverActions: {
      // Profile banners (resized in the browser to at most 3.5 MB).
      bodySizeLimit: "4mb",
    },
  },
  async redirects() {
    if (!redirectVercelHosts) return [];
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: ".*\\.vercel\\.app" }],
        destination: `https://${siteHost}/:path*`,
        permanent: true,
      },
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  // Tailwind CSS v4 is compiled by its Turbopack loader.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    // AVIF first (smaller than WebP at the same quality), WebP as fallback.
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      // Public files stored in a hosted Supabase project's Storage.
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" },
    ],
  },
};

export default withNextIntl(nextConfig);
