import { z } from "zod";

import {
  FEELINGS,
  MAX_FEELINGS,
  MAX_TAGS,
  normalizeTags,
  OCCASIONS,
  TAG_PATTERN,
  TEMPERATURE_MAX,
  TEMPERATURE_MIN,
  WEATHERS,
} from "./constants";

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

/**
 * The optional details of a wear: time of day, weather and temperature as the
 * user typed them, and how it felt. Shared by the log form and Quick Log.
 */
export const wearDetails = {
  worn_at: z
    .string()
    .transform((value) => (value === "" ? null : value))
    .refine((value) => value === null || /^([01]\d|2[0-3]):[0-5]\d$/.test(value), {
      error: "unknown",
    }),
  weather: z
    .string()
    .transform((value) => (value === "" ? null : value))
    .refine((value) => value === null || (WEATHERS as readonly string[]).includes(value), {
      error: "unknown",
    }),
  temperature_c: z
    .string()
    .transform((value) => (value.trim() === "" ? null : Number(value)))
    .refine(
      (value) =>
        value === null ||
        (Number.isInteger(value) && value >= TEMPERATURE_MIN && value <= TEMPERATURE_MAX),
      { error: "temperatureInvalid" },
    ),
  feelings: z
    .array(z.string())
    .transform((values) => [...new Set(values)])
    .refine(
      (values) =>
        values.length <= MAX_FEELINGS &&
        values.every((value) => (FEELINGS as readonly string[]).includes(value)),
      { error: "feelingsInvalid" },
    ),
};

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
  ...wearDetails,
});

export type LogInput = z.infer<typeof logSchema>;
