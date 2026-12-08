import { z } from "zod";

export const LAYERING_MIN_ITEMS = 2;
export const LAYERING_MAX_ITEMS = 5;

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

/**
 * Splits 100 % across n fragrances as evenly as possible (33/33/34). The
 * remainder goes to the last ones so the total is always exactly 100.
 */
export function evenSplit(n: number): number[] {
  if (n <= 0) return [];
  const base = Math.floor(100 / n);
  const rest = 100 - base * n;
  return Array.from({ length: n }, (_, i) => base + (i >= n - rest ? 1 : 0));
}

/**
 * Sets one share and rebalances the others proportionally so the total stays
 * 100 and nobody drops below 1 %.
 */
export function rebalance(values: number[], index: number, next: number): number[] {
  const n = values.length;
  if (n < 2) return [100];
  const target = Math.min(100 - (n - 1), Math.max(1, Math.round(next)));
  const others = values.map((v, i) => (i === index ? 0 : v));
  const othersTotal = others.reduce((a, b) => a + b, 0);
  const left = 100 - target;
  const result = values.map((v, i) => {
    if (i === index) return target;
    const share = othersTotal > 0 ? (v / othersTotal) * left : left / (n - 1);
    return Math.max(1, Math.floor(share));
  });
  // Fix rounding: give or take the difference from the largest other share.
  let diff = 100 - result.reduce((a, b) => a + b, 0);
  const order = result
    .map((v, i) => ({ v, i }))
    .filter((x) => x.i !== index)
    .sort((a, b) => b.v - a.v);
  let k = 0;
  while (diff !== 0 && order.length > 0) {
    const slot = order[k % order.length];
    const step = diff > 0 ? 1 : -1;
    if (result[slot.i] + step >= 1) {
      result[slot.i] += step;
      diff -= step;
    }
    k += 1;
    if (k > 1000) break;
  }
  return result;
}

/** Fixed, distinct tones for the composition bar (readable in both themes). */
export const LAYER_TONES = ["#c8893a", "#c0707f", "#5b8f8c", "#8f9a5a", "#8a7ab8"] as const;
