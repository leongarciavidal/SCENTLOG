import { z } from "zod";

import { MAX_TAGS, normalizeTags, TAG_PATTERN } from "@/features/logs/schemas";

export const DIARY_STATUSES = ["owned", "tested", "wishlist", "finished"] as const;
export type DiaryStatus = (typeof DIARY_STATUSES)[number];
/**
 * Statuses offered in the interface. "tested" and "finished" stay in the
 * database (a review of a fragrance you don't own still needs a diary entry,
 * stored as "tested") but are not shown or selectable.
 */
export const VISIBLE_STATUSES = ["owned", "wishlist"] as const;
export type VisibleStatus = (typeof VISIBLE_STATUSES)[number];
export const isVisibleStatus = (status: string): status is VisibleStatus =>
  (VISIBLE_STATUSES as readonly string[]).includes(status);

/** "" → null; otherwise 0–5 in steps of 0.5 (same rule as the database). */
const rating = z
  .string()
  .transform((value) => (value === "" ? null : Number(value)))
  .refine((value) => value === null || (value >= 0 && value <= 5 && Number.isInteger(value * 2)), {
    error: "unknown",
  });

/** A date that is not in the future (one day of margin for time zones). */
const addedOn = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, { error: "dateInvalid" })
  .refine(
    (value) => {
      const date = new Date(`${value}T00:00:00Z`);
      const tomorrow = Date.now() + 24 * 60 * 60 * 1000;
      return (
        !Number.isNaN(date.getTime()) && date.getTime() <= tomorrow && date.getUTCFullYear() >= 1900
      );
    },
    { error: "dateInvalid" },
  );

/** Number of bottles owned: "" → 1, otherwise 1–99. */
const quantity = z
  .string()
  .transform((value) => (value.trim() === "" ? 1 : Number(value)))
  .refine((value) => Number.isInteger(value) && value >= 1 && value <= 99, {
    error: "quantityInvalid",
  });

/** Bottle sizes in ml, typed as "200, 60" (commas or spaces). */
const bottleSizes = z
  .string()
  .transform((value) =>
    value
      .split(/[\s,;]+/)
      .filter(Boolean)
      .map(Number),
  )
  .refine((sizes) => sizes.every((ml) => Number.isInteger(ml) && ml > 0 && ml <= 2000), {
    error: "sizesInvalid",
  });

export const diaryEntrySchema = z
  .object({
    status: z.enum(VISIBLE_STATUSES, { error: "required" }),
    rating,
    notes: z
      .string()
      .trim()
      .max(2000, { error: "notesTooLong" })
      .transform((value) => (value === "" ? null : value)),
    is_private: z.boolean(),
    added_on: addedOn,
    quantity,
    bottle_sizes_ml: bottleSizes,
    tags: z
      .string()
      .transform(normalizeTags)
      .refine(
        (tags) =>
          tags.length <= MAX_TAGS && tags.every((tag) => tag.length <= 30 && TAG_PATTERN.test(tag)),
        { error: "tagsInvalid" },
      ),
  })
  // Same rule as the database: never more sizes than bottles.
  .refine((entry) => entry.bottle_sizes_ml.length <= entry.quantity, {
    error: "sizesTooMany",
    path: ["bottle_sizes_ml"],
  });

export type DiaryEntryInput = z.infer<typeof diaryEntrySchema>;
