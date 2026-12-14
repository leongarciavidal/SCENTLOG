import "server-only";

import { FRAGRANCE_CARD_COLUMNS } from "@/features/fragrances/queries";
import { createClient } from "@/lib/supabase/server";

const LOG_COLUMNS =
  `id, worn_on, worn_at, rating, note, occasion, weather, temperature_c, feelings, tags, is_private, created_at, fragrance:fragrances!inner ( ${FRAGRANCE_CARD_COLUMNS} )` as const;

export const LOGS_PAGE_SIZE = 50;

/** A user's diary, newest first. RLS hides private logs from other people. */
export async function getUserLogs(
  userId: string,
  { tag, fragranceId, page = 1 }: { tag?: string; fragranceId?: string; page?: number } = {},
) {
  const supabase = await createClient();
  let query = supabase
    .from("diary_logs")
    .select(LOG_COLUMNS, { count: "exact" })
    .eq("user_id", userId);
  if (tag) query = query.contains("tags", [tag]);
  if (fragranceId) query = query.eq("fragrance_id", fragranceId);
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

/** The viewer's own logs for one fragrance (fragrance page): the latest and the total. */
export async function getMyLogsFor(userId: string, fragranceId: string) {
  const supabase = await createClient();
  const { data, count } = await supabase
    .from("diary_logs")
    .select("id, worn_on", { count: "exact" })
    .eq("user_id", userId)
    .eq("fragrance_id", fragranceId)
    .order("worn_on", { ascending: false })
    .limit(1);
  return { total: count ?? 0, last: data?.[0]?.worn_on ?? null };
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

// ---------------------------------------------------------------------------
// Journal: calendar and statistics
// ---------------------------------------------------------------------------

/** Every log of one calendar month (YYYY-MM), oldest first, for the calendar. */
export async function getMonthLogs(userId: string, month: string) {
  const [year, m] = month.split("-").map(Number);
  const first = `${month}-01`;
  const next = m === 12 ? `${year + 1}-01-01` : `${year}-${String(m + 1).padStart(2, "0")}-01`;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("diary_logs")
    .select(LOG_COLUMNS)
    .eq("user_id", userId)
    .gte("worn_on", first)
    .lt("worn_on", next)
    .order("worn_on", { ascending: true })
    .order("worn_at", { ascending: true, nullsFirst: true })
    .order("created_at", { ascending: true })
    .limit(500);
  if (error) throw new Error(error.message);
  return data ?? [];
}

type Count = { key: string; uses: number };
export type WearStats = {
  total: number;
  fragrances: number;
  first_day: string | null;
  last_day: string | null;
  days_30: number;
  uses_30: number;
  top: { id: string; uses: number; last: string }[];
  monthly: { month: string; uses: number; days: number }[];
  weekly: { week: string; uses: number }[];
  month_of_year: { m: number; uses: number }[];
  contexts: Count[];
  weather: Count[];
  feelings: Count[];
  temperature: { logs: number; min: number; max: number; avg: number } | null;
  owned: number;
  owned_worn_90: number;
  neglected: { id: string; last: string | null; uses: number }[];
};

/**
 * Journal statistics, computed in the database in one call. Row level
 * security applies: visitors only count public logs and public collection
 * entries; the owner counts everything.
 */
export async function getWearStats(userId: string, today: string): Promise<WearStats | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("wear_journal_stats", {
    p_user: userId,
    p_today: today,
  });
  if (error) {
    console.error("[journal] stats", error.code, error.message);
    return null;
  }
  return data as unknown as WearStats;
}
