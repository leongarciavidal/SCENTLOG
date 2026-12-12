import type { Database } from "@/types/database";

/**
 * Where a brand page gets the brand's logo from. Nothing here calls an API:
 * the URLs are built from what the brands row already says, so a page render
 * costs no request of its own. The browser then loads the image directly.
 *
 *   brandfetch  Brandfetch Logo API (https://docs.brandfetch.com/logo-api).
 *               Hotlinked from their CDN with the PUBLIC client id, as their
 *               terms require: never downloaded, proxied, stored or passed
 *               through next/image's optimizer.
 *   official    a file from the brand's own resources, set by an admin.
 *   none        no logo (the provider's one is wrong, or there is none).
 */

type BrandRow = Database["public"]["Tables"]["brands"]["Row"];
export type BrandLogoFields = Pick<
  BrandRow,
  "logo_source" | "logo_domain" | "logo_url" | "logo_dark_url" | "website_url"
>;

export const BRAND_LOGO_COLUMNS = "logo_source, logo_domain, logo_url, logo_dark_url, website_url";

export type BrandLogo = {
  provider: "brandfetch" | "official";
  /** For light backgrounds. */
  onLight: string;
  /** For dark backgrounds. */
  onDark: string;
  /**
   * What to do in the dark theme when onDark is missing or fails: show the
   * light-background logo turned white (single-colour wordmarks), as the
   * provider recommends. True when there is no separate dark version at all.
   */
  whitenOnDark: boolean;
};

/** Height requested from the provider: twice the largest display height. */
const REQUEST_HEIGHT = 128;

export function brandfetchClientId(): string | null {
  const id = process.env.NEXT_PUBLIC_BRANDFETCH_CLIENT_ID?.trim();
  return id ? id : null;
}

/** "https://www.dior.com/fr" → "dior.com". */
export function domainOf(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase() || null;
  } catch {
    return null;
  }
}

/** The domain the provider looks the logo up by (override first, then the website). */
export function logoDomain(brand: Pick<BrandLogoFields, "logo_domain" | "website_url">) {
  return brand.logo_domain ?? domainOf(brand.website_url);
}

/**
 * Brandfetch logo URL. `theme` names the colour of the LOGO, so a dark page
 * needs "light". fallback/404 makes a missing logo fail (and be hidden)
 * instead of showing Brandfetch's own placeholder.
 */
export function brandfetchLogoUrl(domain: string, theme: "light" | "dark", clientId: string) {
  return `https://cdn.brandfetch.io/domain/${encodeURIComponent(domain)}/h/${REQUEST_HEIGHT}/theme/${theme}/fallback/404/logo?c=${encodeURIComponent(clientId)}`;
}

export function resolveBrandLogo(
  brand: BrandLogoFields,
  clientId: string | null = brandfetchClientId(),
): BrandLogo | null {
  if (brand.logo_source === "none") return null;
  if (brand.logo_source === "official") {
    if (!brand.logo_url) return null;
    return {
      provider: "official",
      onLight: brand.logo_url,
      onDark: brand.logo_dark_url ?? brand.logo_url,
      whitenOnDark: !brand.logo_dark_url,
    };
  }
  const domain = logoDomain(brand);
  if (!domain || !clientId) return null;
  return {
    provider: "brandfetch",
    onLight: brandfetchLogoUrl(domain, "dark", clientId),
    onDark: brandfetchLogoUrl(domain, "light", clientId),
    whitenOnDark: false,
  };
}
