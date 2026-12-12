/** Plain values shared by client and server (no zod: safe for the browser bundle). */

export const REVIEW_DIMENSIONS = [
  "longevity",
  "projection",
  "sillage",
  "versatility",
  "value",
] as const;
export type ReviewDimension = (typeof REVIEW_DIMENSIONS)[number];
