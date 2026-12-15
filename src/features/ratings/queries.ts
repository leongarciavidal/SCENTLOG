import "server-only";

import { FRAGRANCE_CARD_COLUMNS } from "@/features/fragrances/queries";
import { getSupabaseConfig } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

import { isValidRating } from "./scale";

export const USER_RATINGS_PAGE_SIZE = 48;
export const USER_RATING_SORTS = ["recent", "highest", "lowest"] as const;
export type UserRatingSort = (typeof USER_RATING_SORTS)[number];

/**
 * A member's own rating statistics: number, mean and half-star distribution.
 * Only the rating column is read (RLS hides private entries from visitors).
 */
export async function getUserRatingSummary(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("user_fragrances")
    .select("rating")
    .eq("user_id", userId)
    .not("rating", "is", null)
    .limit(20000);
  const ratings = (data ?? []).map((r) => Number(r.rating));
  const distribution = Array.from({ length: 10 }, () => 0);
  let sum = 0;
  for (const r of ratings) {
    distribution[Math.round(r * 2) - 1] += 1;
    sum += r;
  }
  return {
    count: ratings.length,
    average: ratings.length ? sum / ratings.length : null,
    distribution,
  };
}

/** A member's rated fragrances (newest, highest or lowest first). */
export async function getUserRatings(
  userId: string,
  { sort, rating, page }: { sort: UserRatingSort; rating: number | null; page: number },
) {
  const supabase = await createClient();
  const from = (page - 1) * USER_RATINGS_PAGE_SIZE;
  let query = supabase
    .from("user_fragrances")
    .select(
      `id, rating, rated_at, is_private, fragrance:fragrances!inner ( ${FRAGRANCE_CARD_COLUMNS} )`,
      { count: "exact" },
    )
    .eq("user_id", userId)
    .not("rating", "is", null);
  if (rating !== null && isValidRating(rating)) query = query.eq("rating", rating);
  query =
    sort === "recent"
      ? query.order("rated_at", { ascending: false, nullsFirst: false })
      : query
          .order("rating", { ascending: sort === "lowest" })
          .order("rated_at", { ascending: false, nullsFirst: false });
  const { data, count } = await query.range(from, from + USER_RATINGS_PAGE_SIZE - 1);
  const total = count ?? 0;
  return {
    items: data ?? [],
    total,
    pageCount: Math.ceil(total / USER_RATINGS_PAGE_SIZE),
  };
}

// ---------------------------------------------------------------------------
// Rankings (all scoring happens in the database: fragrance_rankings)
// ---------------------------------------------------------------------------

export const RANKING_KINDS = ["best", "popular", "month", "year", "new"] as const;
export type RankingKind = (typeof RANKING_KINDS)[number];
export const RANKINGS_PAGE_SIZE = 50;

type Concentration = Database["public"]["Enums"]["fragrance_concentration"];

export async function getRanking({
  kind,
  brand,
  family,
  concentration,
  gender,
  page,
  limit = RANKINGS_PAGE_SIZE,
}: {
  kind: RankingKind;
  brand: string | null;
  family: string | null;
  concentration: Concentration | null;
  gender: string | null;
  page: number;
  /** Page size (a short shelf instead of a full ranking page). */
  limit?: number;
}) {
  if (!getSupabaseConfig()) return { items: [], total: 0, pageCount: 0 };
  const supabase = await createClient();
  const { data: rows, error } = await supabase.rpc("fragrance_rankings", {
    p_kind: kind,
    p_brand: brand ?? undefined,
    p_family: family ?? undefined,
    p_concentration: concentration ?? undefined,
    p_gender: gender ?? undefined,
    p_limit: limit,
    p_offset: (page - 1) * limit,
  });
  if (error) throw new Error(error.message);
  const ranked = rows ?? [];
  if (ranked.length === 0) return { items: [], total: 0, pageCount: 0 };

  const { data: cards } = await supabase
    .from("fragrances")
    .select(FRAGRANCE_CARD_COLUMNS)
    .in(
      "id",
      ranked.map((r) => r.fragrance_id),
    );
  const byId = new Map((cards ?? []).map((c) => [c.id, c]));
  const total = Number(ranked[0].total);
  return {
    items: ranked.flatMap((r, i) => {
      const fragrance = byId.get(r.fragrance_id);
      return fragrance
        ? [
            {
              position: (page - 1) * limit + i + 1,
              votes: r.votes,
              average: Number(r.average),
              score: Number(r.score),
              fragrance,
            },
          ]
        : [];
    }),
    total,
    pageCount: Math.ceil(total / limit),
  };
}

/**
 * Half-star distribution (10 buckets, 0.5 → index 0) of the demo accounts'
 * ratings of one fragrance. Not stored like the real one (rating_dist), so
 * it is counted here: a fragrance has a handful of demo ratings at most.
 */
export async function getDemoRatingDistribution(fragranceId: string): Promise<number[]> {
  const dist = Array<number>(10).fill(0);
  const supabase = createPublicClient();
  const { data } = await supabase
    .from("user_fragrances")
    .select("rating, profile:profiles!user_fragrances_user_id_fkey!inner ( is_demo )")
    .eq("fragrance_id", fragranceId)
    .eq("profile.is_demo", true)
    .not("rating", "is", null)
    .limit(500);
  for (const row of data ?? []) {
    const index = Math.round(Number(row.rating) * 2) - 1;
    if (index >= 0 && index < 10) dist[index] += 1;
  }
  return dist;
}
