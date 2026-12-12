import { z } from "zod";

import { LAYERING_MAX_ITEMS, LAYERING_MIN_ITEMS } from "./constants";

// Plain values and helpers live in constants.ts so client components can use
// them without bundling zod; they are re-exported here for server code.
export * from "./constants";

/** Same rules as public.save_layering() in the database, for instant feedback. */
export const layeringSchema = z
  .object({
    title: z.string().trim().min(1, { error: "required" }).max(80, { error: "titleTooLong" }),
    description: z.string().trim().max(1000, { error: "descriptionTooLong" }),
    application: z.string().trim().max(500, { error: "tooLong" }),
    isPublic: z.boolean(),
    items: z
      .array(
        z.object({
          fragranceId: z.uuid(),
          percentage: z.number().int().min(1).max(99),
        }),
      )
      .min(LAYERING_MIN_ITEMS, { error: "layeringTooFew" })
      .max(LAYERING_MAX_ITEMS, { error: "layeringTooMany" }),
  })
  .refine((value) => new Set(value.items.map((i) => i.fragranceId)).size === value.items.length, {
    error: "layeringDuplicate",
    path: ["items"],
  })
  .refine((value) => value.items.reduce((sum, i) => sum + i.percentage, 0) === 100, {
    error: "layeringPercentages",
    path: ["items"],
  });

export type LayeringInput = z.input<typeof layeringSchema>;
