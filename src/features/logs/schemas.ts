import { z } from "zod";

import { MAX_TAGS, normalizeTags, OCCASIONS, TAG_PATTERN } from "./constants";

// Plain values and helpers live in constants.ts so client components can use
// them without bundling zod; they are re-exported here for server code.
export * from "./constants";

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
