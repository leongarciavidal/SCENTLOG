/** The rating scale: 0.5 to 5 in steps of 0.5 (same rule as the database). */
export const RATING_VALUES = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5] as const;

export function isValidRating(value: number): boolean {
  return value >= 0.5 && value <= 5 && Number.isInteger(value * 2);
}

/** rating_dist index (0-based) → rating value. */
export const bucketValue = (index: number) => (index + 1) / 2;
