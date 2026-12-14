/**
 * A comparison lives entirely in its URL: /compare?f=slug-a,slug-b,slug-c.
 * That makes it shareable and bookmarkable without storing anything.
 */
export const COMPARE_MAX = 4;

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Turns the raw `f` parameter into a clean list: lower-case, valid slugs only,
 * no repeats (the same fragrance can never be compared with itself), at most
 * COMPARE_MAX. Several `f` parameters are accepted too (?f=a&f=b).
 */
export function parseCompareSlugs(raw: string | string[] | undefined): string[] {
  const parts = (Array.isArray(raw) ? raw : raw ? [raw] : [])
    .flatMap((value) => value.split(","))
    .map((value) => value.trim().toLowerCase())
    .filter((value) => value.length > 0 && value.length <= 120 && SLUG.test(value));
  return [...new Set(parts)].slice(0, COMPARE_MAX);
}

/** The canonical comparison URL (without locale) for a list of slugs. */
export function compareHref(slugs: readonly string[]): string {
  return slugs.length ? `/compare?f=${slugs.join(",")}` : "/compare";
}

/** True when the raw parameter is not already in canonical form. */
export function isCanonical(raw: string | string[] | undefined, slugs: readonly string[]) {
  return typeof raw === "string" ? raw === slugs.join(",") : slugs.length === 0 && raw == null;
}
