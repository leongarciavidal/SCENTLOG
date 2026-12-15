import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";

/** Without a "seen" mark, notifications from the last two weeks count as new. */
export const DEFAULT_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;

/**
 * How many notifications arrived after `since` (for the header badge).
 * Works with the server client or the browser client: Row Level Security
 * limits both to what the signed-in user may see.
 */
export async function countNew(
  supabase: SupabaseClient<Database>,
  userId: string,
  since: string,
): Promise<number> {
  const head = { count: "exact" as const, head: true };
  // Replies come from an RPC; it runs alongside the four counts.
  const repliesP = supabase.rpc("notification_replies", { p_limit: 30 });
  const results = await Promise.all([
    supabase
      .from("follows")
      .select("follower_id", head)
      .eq("following_id", userId)
      .neq("follower_id", userId)
      .gt("created_at", since),
    supabase
      .from("review_likes")
      .select("user_id, review:reviews!review_likes_review_id_fkey!inner ( user_id )", head)
      .eq("review.user_id", userId)
      .neq("user_id", userId)
      .gt("created_at", since),
    supabase
      .from("list_likes")
      .select("user_id, list:lists!list_likes_list_id_fkey!inner ( user_id )", head)
      .eq("list.user_id", userId)
      .neq("user_id", userId)
      .gt("created_at", since),
    supabase
      .from("review_comments")
      .select("id, review:reviews!review_comments_review_id_fkey!inner ( user_id )", head)
      .eq("review.user_id", userId)
      .neq("user_id", userId)
      .gt("created_at", since),
  ]);
  const { data: replies } = await repliesP;
  const newReplies = (replies ?? []).filter((r) => r.created_at > since).length;
  return results.reduce((sum, r) => sum + (r.count ?? 0), 0) + newReplies;
}

/** The "seen up to" time from the cookie value, or the default window. */
export function seenSince(raw: string | undefined): string {
  const time = raw ? Date.parse(decodeCookie(raw)) : NaN;
  return Number.isNaN(time)
    ? new Date(Date.now() - DEFAULT_WINDOW_MS).toISOString()
    : new Date(time).toISOString();
}

/** Older cookies were written URL-encoded by the server ("%3A" for ":"). */
export function decodeCookie(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
