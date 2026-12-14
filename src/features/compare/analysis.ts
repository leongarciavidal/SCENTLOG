import { displayRating, type DisplayRating } from "@/features/ratings/display";

import type { CompareFragrance } from "./queries";

export const LAYERS = ["top", "heart", "base"] as const;
export type Layer = (typeof LAYERS)[number];

export type NoteRef = NonNullable<CompareFragrance["notes"][number]["note"]>;

export type Shared<T> = {
  /** Present in every compared fragrance that documents this kind of data. */
  all: T[];
  /** Present in at least two, but not all. */
  some: T[];
};

export type CompareAnalysis = {
  /** How many fragrances share each note (any layer), by note slug. */
  noteCounts: Map<string, number>;
  accordCounts: Map<string, number>;
  notes: Shared<NoteRef>;
  accords: Shared<string>;
  /** Same family for every fragrance that has one (null if they differ or are unknown). */
  family: CompareFragrance["family"] | null;
  sameBrand: boolean;
  perfumers: { slug: string; name: string }[];
  /** Fragrances with no documented notes / accords (shared data ignores them). */
  withoutNotes: string[];
  withoutAccords: string[];
  ratings: (DisplayRating | null)[];
  bestRatingIndex: number | null;
  maxReviews: number;
  years: { min: number; max: number } | null;
};

function countBy<T>(groups: T[][], key: (item: T) => string) {
  const counts = new Map<string, number>();
  for (const group of groups) {
    for (const k of new Set(group.map(key))) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return counts;
}

/**
 * Pure comparison of the documented data. Only what is stored is compared:
 * a fragrance without notes is never counted as "sharing nothing", it is
 * simply left out of the note comparison and named as undocumented.
 */
export function analyse(items: CompareFragrance[]): CompareAnalysis {
  const notesOf = items.map((f) => f.notes.map((n) => n.note).filter((n): n is NoteRef => !!n));
  const withNotes = notesOf.filter((list) => list.length > 0);
  const noteCounts = countBy(withNotes, (n) => n.slug);
  const noteRefs = new Map<string, NoteRef>();
  for (const list of withNotes) for (const n of list) noteRefs.set(n.slug, n);

  const accordsOf = items.map((f) => f.accords ?? []);
  const withAccords = accordsOf.filter((list) => list.length > 0);
  const accordCounts = countBy(withAccords, (a) => a);

  const split = <T>(counts: Map<string, number>, total: number, resolve: (k: string) => T) => {
    const all: T[] = [];
    const some: T[] = [];
    if (total < 2) return { all, some };
    for (const [k, n] of counts) {
      if (n === total) all.push(resolve(k));
      else if (n >= 2) some.push(resolve(k));
    }
    return { all, some };
  };

  const families = items.map((f) => f.family).filter((f) => f !== null);
  const family =
    families.length >= 2 &&
    families.length === items.length &&
    families.every((f) => f.slug === families[0].slug)
      ? families[0]
      : null;

  const perfumerLists = items.map((f) =>
    f.perfumers.map((p) => p.perfumer).filter((p): p is { slug: string; name: string } => !!p),
  );
  const perfumerCounts = countBy(
    perfumerLists.filter((l) => l.length),
    (p) => p.slug,
  );
  const perfumerRefs = new Map(perfumerLists.flat().map((p) => [p.slug, p]));
  const perfumers = [...perfumerCounts]
    .filter(([, n]) => n >= 2)
    .map(([slug]) => perfumerRefs.get(slug)!)
    .filter(Boolean);

  const ratings = items.map((f) => displayRating(f));
  let bestRatingIndex: number | null = null;
  ratings.forEach((r, i) => {
    if (!r) return;
    const best = bestRatingIndex === null ? null : ratings[bestRatingIndex];
    if (!best || r.average > best.average) bestRatingIndex = i;
  });
  // A tie at the top is not a "best".
  if (bestRatingIndex !== null) {
    const top = ratings[bestRatingIndex]!.average;
    if (ratings.filter((r) => r && r.average === top).length > 1) bestRatingIndex = null;
  }

  const years = items.map((f) => f.release_year).filter((y): y is number => y !== null);

  return {
    noteCounts,
    accordCounts,
    notes: split(noteCounts, withNotes.length, (k) => noteRefs.get(k)!),
    accords: split(accordCounts, withAccords.length, (k) => k),
    family,
    sameBrand: items.length >= 2 && items.every((f) => f.brand.slug === items[0].brand.slug),
    perfumers,
    withoutNotes: items.filter((_, i) => notesOf[i].length === 0).map((f) => f.slug),
    withoutAccords: items.filter((_, i) => accordsOf[i].length === 0).map((f) => f.slug),
    ratings,
    bestRatingIndex,
    maxReviews: Math.max(0, ...items.map((f) => f.review_count)),
    years: years.length ? { min: Math.min(...years), max: Math.max(...years) } : null,
  };
}
