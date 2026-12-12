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
  const [follows, reviewLikes, listLikes, comments, replies] = await Promise.all([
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
    supabase.rpc("notification_replies", { p_limit: PER_KIND }),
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
    ...(replies.data ?? []).map((row) => ({
      kind: "reply" as const,
      key: `reply:${row.id}`,
      created_at: row.created_at,
      actor: {
        username: row.actor_username,
        display_name: row.actor_display_name,
        avatar_url: row.actor_avatar_url,
        is_demo: row.actor_is_demo,
      },
      reviewId: row.review_id,
      reviewAuthor: row.review_author_display_name || row.review_author_username,
      fragrance: `${row.brand_name} ${row.fragrance_name}`,
      body: row.body,
    })),
  ];
  return groupLikes(items)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, LIMIT);
}

type Actor = {
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  is_demo: boolean;
};

/**
 * Several likes on the same review or list become one notification ("Ana and
 * 3 others liked your review"): the newest liker leads, the rest are `others`.
 */
function groupLikes<T extends { kind: string; key: string; created_at: string; actor: Actor }>(
  items: T[],
): (T & { others: Actor[] })[] {
  const groups = new Map<string, T & { others: Actor[] }>();
  const result: (T & { others: Actor[] })[] = [];
  for (const item of [...items].sort((a, b) => b.created_at.localeCompare(a.created_at))) {
    const target =
      item.kind === "reviewLike"
        ? `review:${(item as unknown as { review: { id: string } }).review.id}`
        : item.kind === "listLike"
          ? `list:${(item as unknown as { list: { id: string } }).list.id}`
          : null;
    const existing = target ? groups.get(target) : undefined;
    if (existing) {
      existing.others.push(item.actor);
      continue;
    }
    const entry = { ...item, others: [] as Actor[] };
    if (target) groups.set(target, entry);
    result.push(entry);
  }
  return result;
}

export type Notification = Awaited<ReturnType<typeof getNotifications>>[number];

/** How many arrived after `since` (capped, for the header badge). */
export async function countNewNotifications(userId: string, since: string) {
  const supabase = await createClient();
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
