/** Plain values shared by client and server (no zod: safe for the browser bundle). */

/** Same values as the diary_logs_occasion_valid constraint. */
export const OCCASIONS = [
  "daily",
  "work",
  "evening",
  "date",
  "special",
  "sport",
  "travel",
  "home",
] as const;
export type Occasion = (typeof OCCASIONS)[number];

export const TAG_PATTERN = /^[\p{Ll}\p{Nd}]+(-[\p{Ll}\p{Nd}]+)*$/u;
export const MAX_TAGS = 10;

/**
 * "Verano, noche de cena" → ["verano", "noche-de-cena"]. Lower-case, spaces
 * become hyphens, punctuation is dropped, duplicates removed.
 */
export function normalizeTags(value: string): string[] {
  const tags = value
    .split(/[,;\n]+/)
    .map((tag) =>
      tag
        .trim()
        .toLocaleLowerCase("es")
        .replace(/^#/, "")
        .replace(/[\s_]+/g, "-")
        .replace(/[^\p{Ll}\p{Nd}-]/gu, "")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, ""),
    )
    .filter(Boolean);
  return [...new Set(tags)];
}
