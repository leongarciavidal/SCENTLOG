/**
 * The rating a visitor sees: real ratings and demo-account ratings together.
 *
 * Only for display. The two are stored apart (rating_* and demo_rating_*), so
 * the demo ones never reach the rankings or structured data, and they go away
 * entirely when the demo content is removed.
 */
export type DisplayRating = { average: number; count: number; demoCount: number };

type Source = {
  rating_avg: number | string | null;
  rating_count: number;
  demo_rating_avg?: number | string | null;
  demo_rating_count?: number | null;
};

export function displayRating(f: Source): DisplayRating | null {
  const real = f.rating_avg === null ? 0 : f.rating_count;
  const demo = f.demo_rating_avg == null ? 0 : (f.demo_rating_count ?? 0);
  const count = real + demo;
  if (count === 0) return null;
  const sum =
    (real ? Number(f.rating_avg) * real : 0) + (demo ? Number(f.demo_rating_avg) * demo : 0);
  return { average: Math.round((sum / count) * 100) / 100, count, demoCount: demo };
}
