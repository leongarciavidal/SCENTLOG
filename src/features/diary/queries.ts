import "server-only";

import { FRAGRANCE_CARD_COLUMNS } from "@/features/fragrances/queries";
import { createClient } from "@/lib/supabase/server";

import { VISIBLE_STATUSES, type DiaryStatus } from "./schemas";

/** The signed-in user's entry for a fragrance (or null). */
export async function getMyDiaryEntry(userId: string, fragranceId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("user_fragrances")
    .select("id, status, rating, notes, is_private, added_on, quantity, bottle_sizes_ml, tags")
    .eq("user_id", userId)
    .eq("fragrance_id", fragranceId)
    .maybeSingle();
  return data;
}

export const COLLECTION_SORTS = ["recent", "rating", "az"] as const;
export type CollectionSort = (typeof COLLECTION_SORTS)[number];
export const COLLECTION_PAGE_SIZE = 24;

const ENTRY_COLUMNS =
  `id, status, rating, notes, is_private, added_on, quantity, tags, fragrance:fragrances!inner ( ${FRAGRANCE_CARD_COLUMNS} )` as const;

/**
 * A user's diary, optionally filtered by status. RLS hides private entries
 * from everyone except their owner.
 */
export async function getCollection(
  userId: string,
  { status, sort, page }: { status?: DiaryStatus; sort: CollectionSort; page: number },
) {
  const supabase = await createClient();
  let query = supabase
    .from("user_fragrances")
    .select(ENTRY_COLUMNS, { count: "exact" })
    .eq("user_id", userId);
  query = status ? query.eq("status", status) : query.in("status", [...VISIBLE_STATUSES]);

  if (sort === "rating") {
    query = query
      .order("rating", { ascending: false, nullsFirst: false })
      .order("added_on", { ascending: false });
  } else if (sort === "az") {
    query = query.order("name", { referencedTable: "fragrance" });
  } else {
    query = query.order("added_on", { ascending: false }).order("created_at", { ascending: false });
  }

  const from = (page - 1) * COLLECTION_PAGE_SIZE;
  const { data, count, error } = await query
    .order("id")
    .range(from, from + COLLECTION_PAGE_SIZE - 1);
  if (error && error.code !== "PGRST103") throw new Error(error.message);

  let items = data ?? [];
  // Ordering by a joined column sorts inside the join only; sort the page here.
  if (sort === "az")
    items = [...items].sort((a, b) => a.fragrance.name.localeCompare(b.fragrance.name));
  const total = count ?? 0;
  return { items, total, pageCount: Math.ceil(total / COLLECTION_PAGE_SIZE) };
}

export type CollectionEntry = Awaited<ReturnType<typeof getCollection>>["items"][number];

export async function getRecentEntries(userId: string, limit = 8) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("user_fragrances")
    .select(ENTRY_COLUMNS)
    .eq("user_id", userId)
    .in("status", [...VISIBLE_STATUSES])
    .order("added_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  return data ?? [];
}

/** All of a user's diary fragrances (for the top-four picker). */
export async function getFavoriteCandidates(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("user_fragrances")
    .select("fragrance:fragrances!inner ( id, name, concentration, brand:brands!inner ( name ) )")
    .eq("user_id", userId)
    .in("status", [...VISIBLE_STATUSES]);
  return (data ?? [])
    .map((row) => row.fragrance)
    .sort((a, b) => `${a.brand.name} ${a.name}`.localeCompare(`${b.brand.name} ${b.name}`));
}

/** Entry columns plus the house's segment (designer / niche / …) for shelf filters. */
const SHELF_COLUMNS =
  `id, status, rating, notes, is_private, added_on, quantity, tags, fragrance:fragrances!inner (
  id, slug, name, concentration, release_year, image_url, rating_avg, rating_count, review_count, created_at,
  demo_rating_avg, demo_rating_count,
  brand:brands!inner ( name, slug, segment ),
  family:fragrance_families ( slug, name_en, name_es )
)` as const;

/**
 * Every entry of one status (owned / wishlist) for a user, for the profile
 * Collection and Wishlist pages. Personal collections are small, so search,
 * filters and sorting run on this list in memory.
 */
export async function getEntriesByStatus(userId: string, status: "owned" | "wishlist") {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("user_fragrances")
    .select(SHELF_COLUMNS)
    .eq("user_id", userId)
    .eq("status", status)
    .order("added_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(2000);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export type StatusEntry = Awaited<ReturnType<typeof getEntriesByStatus>>[number];

/** Collection / wishlist entries carrying a tag (profile tag page). */
export async function getEntriesWithTag(userId: string, tag: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("user_fragrances")
    .select(ENTRY_COLUMNS)
    .eq("user_id", userId)
    .in("status", [...VISIBLE_STATUSES])
    .contains("tags", [tag])
    .order("added_on", { ascending: false })
    .limit(200);
  return data ?? [];
}
