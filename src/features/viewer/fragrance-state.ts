import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";

/**
 * Everything on a fragrance page that belongs to the member looking at it:
 * their collection entry, review, lists, likes and wears. Loaded in the
 * browser with their own session (Row Level Security applies), so the page
 * itself stays the same for everyone and can be cached.
 */
export async function loadFragranceViewerState(
  supabase: SupabaseClient<Database>,
  userId: string,
  fragranceId: string,
) {
  const [entry, review, likedReviews, lists, memberships, liked, logs] = await Promise.all([
    supabase
      .from("user_fragrances")
      .select("id, status, rating, notes, is_private, added_on, quantity, bottle_sizes_ml, tags")
      .eq("user_id", userId)
      .eq("fragrance_id", fragranceId)
      .maybeSingle(),
    supabase
      .from("reviews")
      .select(
        "id, body, longevity, projection, sillage, versatility, value, seasons, times, photos:review_photos ( id, path, thumb_path, width, height, position )",
      )
      .eq("user_id", userId)
      .eq("fragrance_id", fragranceId)
      .maybeSingle(),
    supabase
      .from("review_likes")
      .select("review_id, review:reviews!inner ( fragrance_id )")
      .eq("user_id", userId)
      .eq("review.fragrance_id", fragranceId),
    supabase
      .from("lists")
      .select("id, title, is_public")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false }),
    supabase
      .from("list_fragrances")
      .select("list_id, lists!inner ( user_id )")
      .eq("fragrance_id", fragranceId)
      .eq("lists.user_id", userId),
    supabase
      .from("fragrance_likes")
      .select("fragrance_id")
      .eq("user_id", userId)
      .eq("fragrance_id", fragranceId)
      .maybeSingle(),
    supabase
      .from("diary_logs")
      .select("id, worn_on", { count: "exact" })
      .eq("user_id", userId)
      .eq("fragrance_id", fragranceId)
      .order("worn_on", { ascending: false })
      .limit(1),
  ]);

  const inList = new Set((memberships.data ?? []).map((m) => m.list_id));
  return {
    diaryEntry: entry.data,
    myReview: review.data,
    likedReviewIds: new Set((likedReviews.data ?? []).map((row) => row.review_id)),
    myLists: (lists.data ?? []).map((list) => ({ ...list, contains: inList.has(list.id) })),
    liked: Boolean(liked.data),
    logs: { total: logs.count ?? 0, last: logs.data?.[0]?.worn_on ?? null },
  };
}

export type FragranceViewerState = Awaited<ReturnType<typeof loadFragranceViewerState>>;
