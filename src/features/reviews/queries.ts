import "server-only";

import { cache } from "react";

import { getSupabaseConfig } from "@/lib/env";
import type { QueryResult } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";

/** Everything needed to render a review card. */
export const REVIEW_COLUMNS = `
  id, user_id, fragrance_id, body, language, created_at, updated_at, like_count, comment_count,
  translations:review_translations ( target_language, translated_body ),
  longevity, projection, sillage, versatility, value, seasons, times,
  author:profiles!reviews_user_id_fkey ( username, display_name, avatar_url, is_demo ),
  entry:user_fragrances!reviews_diary_entry_fk ( rating ),
  photos:review_photos ( id, path, thumb_path, width, height, position ),
  fragrance:fragrances!reviews_fragrance_id_fkey ( slug, name, concentration, release_year, image_url, brand:brands!inner ( name ), family:fragrance_families ( slug ) )
` as const;

type ServerClient = Awaited<ReturnType<typeof createClient>>;
function reviews(supabase: ServerClient) {
  return supabase.from("reviews").select(REVIEW_COLUMNS);
}

export type ReviewCardData = NonNullable<Awaited<ReturnType<typeof reviews>>["data"]>[number];

export async function getRecentReviews(limit = 3): Promise<QueryResult<ReviewCardData[]>> {
  if (!getSupabaseConfig()) return { status: "unconfigured" };
  const { data, error } = await reviews(await createClient())
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) return { status: "error", message: error.message };
  return { status: "ok", data };
}

export async function getFragranceReviews(fragranceId: string, limit = 30) {
  const { data } = await reviews(await createClient())
    .eq("fragrance_id", fragranceId)
    .order("like_count", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  return data ?? [];
}

export async function getMyReview(userId: string, fragranceId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("reviews")
    .select(
      "id, body, longevity, projection, sillage, versatility, value, seasons, times, photos:review_photos ( id, path, thumb_path, width, height, position )",
    )
    .eq("user_id", userId)
    .eq("fragrance_id", fragranceId)
    .maybeSingle();
  return data;
}

export const getReviewById = cache(async (id: string) => {
  const { data, error } = await reviews(await createClient())
    .eq("id", id)
    .maybeSingle();
  if (error && error.code !== "22P02") throw new Error(error.message);
  return data ?? null;
});

export async function getUserReviews(
  userId: string,
  limit = 100,
  /** "best": most liked first (then newest), for a profile's highlights. */
  order: "recent" | "best" = "recent",
) {
  let query = reviews(await createClient()).eq("user_id", userId);
  if (order === "best") query = query.order("like_count", { ascending: false });
  const { data } = await query.order("created_at", { ascending: false }).limit(limit);
  return data ?? [];
}

/** Which of these reviews the user has liked (for the heart state). */
export async function getLikedReviewIds(userId: string | null | undefined, reviewIds: string[]) {
  if (!userId || reviewIds.length === 0) return new Set<string>();
  const supabase = await createClient();
  const { data } = await supabase
    .from("review_likes")
    .select("review_id")
    .eq("user_id", userId)
    .in("review_id", reviewIds);
  return new Set((data ?? []).map((row) => row.review_id));
}

/** Reviews of one fragrance the user has liked (one query, no review ids needed). */
export async function getLikedReviewIdsForFragrance(
  userId: string | null | undefined,
  fragranceId: string,
) {
  if (!userId) return new Set<string>();
  const supabase = await createClient();
  const { data } = await supabase
    .from("review_likes")
    .select("review_id, review:reviews!inner ( fragrance_id )")
    .eq("user_id", userId)
    .eq("review.fragrance_id", fragranceId);
  return new Set((data ?? []).map((row) => row.review_id));
}

export async function getReviewComments(reviewId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("review_comments")
    .select(
      "id, user_id, body, created_at, author:profiles!review_comments_user_id_fkey ( username, display_name, avatar_url, is_demo )",
    )
    .eq("review_id", reviewId)
    .order("created_at", { ascending: true });
  return data ?? [];
}

/** Reviews a user has liked, most recently liked first. */
export async function getLikedReviews(userId: string, limit = 50) {
  const supabase = await createClient();
  const { data: likes } = await supabase
    .from("review_likes")
    .select("review_id")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  const ids = (likes ?? []).map((like) => like.review_id);
  if (ids.length === 0) return [];
  const { data } = await reviews(supabase).in("id", ids);
  const order = new Map(ids.map((id, index) => [id, index]));
  return (data ?? []).sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
}

// ---------------------------------------------------------------------------
// Community photos: every photo posted in reviews of one fragrance
// ---------------------------------------------------------------------------
export const COMMUNITY_PHOTO_COLUMNS = `
  id, review_id, path, thumb_path, width, height, created_at,
  author:profiles!review_photos_user_id_fkey ( username, display_name, avatar_url )
` as const;

export async function getFragrancePhotos(fragranceId: string, limit = 12, offset = 0) {
  const supabase = await createClient();
  const { data, count } = await supabase
    .from("review_photos")
    .select(COMMUNITY_PHOTO_COLUMNS, { count: "exact" })
    .eq("fragrance_id", fragranceId)
    .order("created_at", { ascending: false })
    .order("id")
    .range(offset, offset + limit - 1);
  return { photos: data ?? [], total: count ?? 0 };
}

export type CommunityPhoto = Awaited<ReturnType<typeof getFragrancePhotos>>["photos"][number];

type Dim = { avg: number | null; n: number };
export type ReviewInsights = {
  dimensions: Record<"longevity" | "projection" | "sillage" | "versatility" | "value", Dim>;
  wear: Record<"voters" | "spring" | "summer" | "autumn" | "winter" | "day" | "night", number>;
  spread: { n: number; sd: number };
  trend: { month: string; avg: number; n: number }[];
};

/** Performance, wear votes, agreement and trend from authentic reviews and ratings. */
export async function getReviewInsights(fragranceId: string): Promise<ReviewInsights | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("fragrance_review_insights", {
    p_fragrance_id: fragranceId,
  });
  if (error) {
    console.error("[reviews] insights", error.code, error.message);
    return null;
  }
  return data as unknown as ReviewInsights;
}
