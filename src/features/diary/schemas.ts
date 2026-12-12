import { z } from "zod";

import { VISIBLE_STATUSES } from "./constants";

// Plain values and helpers live in constants.ts so client components can use
// them without bundling zod; they are re-exported here for server code.
export * from "./constants";

import { MAX_TAGS, normalizeTags, TAG_PATTERN } from "@/features/logs/schemas";

// The rating is not part of the collection form: it is saved on its own
// (features/ratings), so editing a collection entry never changes it.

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
