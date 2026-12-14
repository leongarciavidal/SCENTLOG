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

/** Same values as the diary_logs_weather_valid constraint. */
export const WEATHERS = [
  "sunny",
  "cloudy",
  "rainy",
  "stormy",
  "snowy",
  "windy",
  "foggy",
  "humid",
] as const;
export type Weather = (typeof WEATHERS)[number];

/** Same values as the diary_logs_feelings_valid constraint. */
export const FEELINGS = [
  "confident",
  "relaxed",
  "cozy",
  "fresh",
  "elegant",
  "energized",
  "sensual",
  "nostalgic",
  "happy",
  "focused",
  "comforted",
  "mysterious",
] as const;
export type Feeling = (typeof FEELINGS)[number];
export const MAX_FEELINGS = 6;

/** Temperature as typed by the user, in °C (diary_logs_temperature_range). */
export const TEMPERATURE_MIN = -40;
export const TEMPERATURE_MAX = 55;
