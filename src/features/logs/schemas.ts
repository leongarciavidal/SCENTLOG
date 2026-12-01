import { z } from "zod";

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

const rating = z
  .string()
  .transform((value) => (value === "" ? null : Number(value)))
  .refine((value) => value === null || (value >= 0 && value <= 5 && Number.isInteger(value * 2)), {
    error: "unknown",
  });

const wornOn = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, { error: "dateInvalid" })
  .refine(
    (value) => {
      const date = new Date(`${value}T00:00:00Z`);
      return (
        !Number.isNaN(date.getTime()) &&
        date.getTime() <= Date.now() + 24 * 60 * 60 * 1000 &&
        date.getUTCFullYear() >= 1900
      );
    },
    { error: "dateInvalid" },
  );

export const logSchema = z.object({
  worn_on: wornOn,
  rating,
  note: z
    .string()
    .trim()
    .max(2000, { error: "notesTooLong" })
    .transform((value) => (value === "" ? null : value)),
  occasion: z
    .string()
    .transform((value) => (value === "" ? null : value))
    .refine((value) => value === null || (OCCASIONS as readonly string[]).includes(value), {
      error: "unknown",
    }),
  tags: z
    .string()
    .transform(normalizeTags)
    .refine(
      (tags) =>
        tags.length <= MAX_TAGS && tags.every((tag) => tag.length <= 30 && TAG_PATTERN.test(tag)),
      { error: "tagsInvalid" },
    ),
  is_private: z.boolean(),
});

export type LogInput = z.infer<typeof logSchema>;
