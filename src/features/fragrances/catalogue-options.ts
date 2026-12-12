/** Plain values shared by client and server (no zod: safe for the browser bundle). */

export const SORT_OPTIONS = ["popular", "rating", "reviews", "newest", "added", "az"] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];

export const CONCENTRATIONS = ["edc", "edt", "edp", "parfum", "extrait", "other"] as const;
export const SEGMENTS = ["designer", "niche", "middle_eastern", "mass"] as const;
/**
 * Catalogue categories. "luxury" is not a brand segment: it is the private
 * (prestige) lines of a house — Dior La Collection Privée, Tom Ford Private
 * Blend… — so "designer" lists a designer house's mainstream line only.
 */
export const SEGMENT_FILTERS = [...SEGMENTS, "luxury"] as const;
export type SegmentFilter = (typeof SEGMENT_FILTERS)[number];
export const GENDERS = ["masculine", "feminine", "unisex"] as const;
/** Same controlled vocabulary as the fragrances_accords_valid constraint. */
export const ACCORDS = [
  "amber",
  "animalic",
  "aquatic",
  "aromatic",
  "balsamic",
  "citrus",
  "coconut",
  "coffee",
  "earthy",
  "floral",
  "fresh",
  "fresh-spicy",
  "fruity",
  "gourmand",
  "green",
  "honey",
  "iris",
  "lavender",
  "leather",
  "marine",
  "musky",
  "oud",
  "powdery",
  "rose",
  "smoky",
  "sweet",
  "tobacco",
  "tropical",
  "vanilla",
  "warm-spicy",
  "white-floral",
  "woody",
] as const;
export type Accord = (typeof ACCORDS)[number];

/** Wear filters, fed by authentic reviewers' season and day/night votes. */
export const SEASONS = ["spring", "summer", "autumn", "winter"] as const;
export type Season = (typeof SEASONS)[number];
export const TIMES = ["day", "night"] as const;
export type WearTime = (typeof TIMES)[number];
