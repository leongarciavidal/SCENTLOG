import "server-only";

import { cookies } from "next/headers";

import { createClient } from "@/lib/supabase/server";

import { SEEN_COOKIE } from "./constants";

/**
 * Notifications are read straight from the public social tables (follows,
 * likes and comments on your own content), so they need no table of their own.
 * Your own actions are left out. "Seen" is a cookie holding the time of the
 * newest notification you have opened the page for.
 */
const PER_KIND = 30;
const LIMIT = 50;
/** Without the cookie (new device or never opened), only recent ones count as new. */
const DEFAULT_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;

const ACTOR = "username, display_name, avatar_url, is_demo";
const REVIEW =
  "id, user_id, fragrance:fragrances!reviews_fragrance_id_fkey ( name, brand:brands!inner ( name ) )";

export async function getSeenAt(): Promise<string> {
  const raw = (await cookies()).get(SEEN_COOKIE)?.value;
  const time = raw ? Date.parse(raw) : NaN;
  return Number.isNaN(time)
    ? new Date(Date.now() - DEFAULT_WINDOW_MS).toISOString()
    : new Date(time).toISOString();
}

export async function getNotifications(userId: string) {
  const supabase = await createClient();
  const [follows, reviewLikes, listLikes, comments] = await Promise.all([
    supabase
      .from("follows")
      .select(`created_at, follower_id, actor:profiles!follows_follower_id_fkey ( ${ACTOR} )`)
      .eq("following_id", userId)
      .neq("follower_id", userId)
      .order("created_at", { ascending: false })
      .limit(PER_KIND),
    supabase
      .from("review_likes")
      .select(
        `created_at, user_id, actor:profiles!review_likes_user_id_fkey ( ${ACTOR} ),
         review:reviews!review_likes_review_id_fkey!inner ( ${REVIEW} )`,
      )
      .eq("review.user_id", userId)
      .neq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(PER_KIND),
    supabase
      .from("list_likes")
      .select(
        `created_at, user_id, actor:profiles!list_likes_user_id_fkey ( ${ACTOR} ),
         list:lists!list_likes_list_id_fkey!inner ( id, title, user_id )`,
      )
      .eq("list.user_id", userId)
      .neq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(PER_KIND),
    supabase
      .from("review_comments")
      .select(
        `id, created_at, body, user_id, actor:profiles!review_comments_user_id_fkey ( ${ACTOR} ),
         review:reviews!review_comments_review_id_fkey!inner ( ${REVIEW} )`,
      )
      .eq("review.user_id", userId)
      .neq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(PER_KIND),
  ]);

  const items = [
    ...(follows.data ?? []).map((row) => ({
      kind: "follow" as const,
      key: `follow:${row.follower_id}`,
      created_at: row.created_at,
      actor: row.actor,
    })),
    ...(reviewLikes.data ?? []).map((row) => ({
      kind: "reviewLike" as const,
      key: `review-like:${row.user_id}:${row.review.id}`,
      created_at: row.created_at,
      actor: row.actor,
      review: row.review,
    })),
    ...(listLikes.data ?? []).map((row) => ({
      kind: "listLike" as const,
      key: `list-like:${row.user_id}:${row.list.id}`,
      created_at: row.created_at,
      actor: row.actor,
      list: row.list,
    })),
    ...(comments.data ?? []).map((row) => ({
      kind: "comment" as const,
      key: `comment:${row.id}`,
      created_at: row.created_at,
      actor: row.actor,
      review: row.review,
      body: row.body,
    })),
  ];
  return items.sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, LIMIT);
}

export type Notification = Awaited<ReturnType<typeof getNotifications>>[number];

/** How many arrived after `since` (capped, for the header badge). */
export async function countNewNotifications(userId: string, since: string) {
  const supabase = await createClient();
  const head = { count: "exact" as const, head: true };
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
  return results.reduce((sum, r) => sum + (r.count ?? 0), 0);
}
