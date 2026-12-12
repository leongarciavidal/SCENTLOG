import "server-only";

import { FRAGRANCE_CARD_COLUMNS } from "@/features/fragrances/queries";
import { createClient } from "@/lib/supabase/server";

const LOG_COLUMNS =
  `id, worn_on, rating, note, occasion, tags, is_private, created_at, fragrance:fragrances!inner ( ${FRAGRANCE_CARD_COLUMNS} )` as const;

export const LOGS_PAGE_SIZE = 50;

/** A user's diary, newest first. RLS hides private logs from other people. */
export async function getUserLogs(
  userId: string,
  { tag, page = 1 }: { tag?: string; page?: number } = {},
) {
  const supabase = await createClient();
  let query = supabase
    .from("diary_logs")
    .select(LOG_COLUMNS, { count: "exact" })
    .eq("user_id", userId);
  if (tag) query = query.contains("tags", [tag]);
  const from = (page - 1) * LOGS_PAGE_SIZE;
  const { data, count, error } = await query
    .order("worn_on", { ascending: false })
    .order("created_at", { ascending: false })
    .range(from, from + LOGS_PAGE_SIZE - 1);
  if (error && error.code !== "PGRST103") throw new Error(error.message);
  const total = count ?? 0;
  return { items: data ?? [], total, pageCount: Math.ceil(total / LOGS_PAGE_SIZE) };
}

export type DiaryLog = Awaited<ReturnType<typeof getUserLogs>>["items"][number];

/** The viewer's own logs for one fragrance (fragrance page). */
export async function getMyLogsFor(userId: string, fragranceId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("diary_logs")
    .select("id, worn_on, rating, note, occasion, tags, is_private")
    .eq("user_id", userId)
    .eq("fragrance_id", fragranceId)
    .order("worn_on", { ascending: false })
    .limit(20);
  return data ?? [];
}

/** Tags a user has used, with how many logs carry each one. */
export async function getUserTags(userId: string) {
  const supabase = await createClient();
  const [{ data }, { data: entries }] = await Promise.all([
    supabase
      .from("diary_logs")
      .select("tags")
      .eq("user_id", userId)
      .not("tags", "eq", "{}")
      .limit(5000),
    supabase
      .from("user_fragrances")
      .select("tags")
      .eq("user_id", userId)
      .in("status", ["owned", "wishlist"])
      .not("tags", "eq", "{}")
      .limit(5000),
  ]);
  const counts = new Map<string, number>();
  for (const row of [...(data ?? []), ...(entries ?? [])]) {
    for (const tag of row.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

// ---------------------------------------------------------------------------
// Likes
// ---------------------------------------------------------------------------
export async function isFragranceLiked(userId: string | null | undefined, fragranceId: string) {
  if (!userId) return false;
  const supabase = await createClient();
  const { data } = await supabase
    .from("fragrance_likes")
    .select("fragrance_id")
    .eq("user_id", userId)
    .eq("fragrance_id", fragranceId)
    .maybeSingle();
  return Boolean(data);
}

export async function getFragranceLikeCount(fragranceId: string) {
  const supabase = await createClient();
  const { count } = await supabase
    .from("fragrance_likes")
    .select("user_id", { count: "exact", head: true })
    .eq("fragrance_id", fragranceId);
  return count ?? 0;
}

export async function getLikedFragrances(userId: string, limit = 100) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("fragrance_likes")
    .select(`created_at, fragrance:fragrances!inner ( ${FRAGRANCE_CARD_COLUMNS} )`)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return data ?? [];
}
