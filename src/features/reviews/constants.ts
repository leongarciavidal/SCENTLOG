/** Plain values shared by client and server (no zod: safe for the browser bundle). */

export const REVIEW_DIMENSIONS = [
  "longevity",
  "projection",
  "sillage",
  "versatility",
  "value",
] as const;
export type ReviewDimension = (typeof REVIEW_DIMENSIONS)[number];

export const REVIEW_SEASONS = ["spring", "summer", "autumn", "winter"] as const;
export const REVIEW_TIMES = ["day", "night"] as const;
export type ReviewSeason = (typeof REVIEW_SEASONS)[number];
export type ReviewTime = (typeof REVIEW_TIMES)[number];
export const REVIEW_MAX_LENGTH = 10000;
