import "server-only";

import { createClient } from "@/lib/supabase/server";

export async function isFollowing(viewerId: string | null | undefined, targetId: string) {
  if (!viewerId || viewerId === targetId) return false;
  const supabase = await createClient();
  const { data } = await supabase
    .from("follows")
    .select("follower_id")
    .eq("follower_id", viewerId)
    .eq("following_id", targetId)
    .maybeSingle();
  return Boolean(data);
}

const PERSON = "id, username, display_name, avatar_url, bio, is_demo";

export async function getFollowers(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("follows")
    .select(`created_at, person:profiles!follows_follower_id_fkey ( ${PERSON} )`)
    .eq("following_id", userId)
    .order("created_at", { ascending: false })
    .limit(200);
  return (data ?? []).map((row) => row.person);
}

export async function getFollowing(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("follows")
    .select(`created_at, person:profiles!follows_following_id_fkey ( ${PERSON} )`)
    .eq("follower_id", userId)
    .order("created_at", { ascending: false })
    .limit(200);
  return (data ?? []).map((row) => row.person);
}

/** Which of these people the viewer follows (for the buttons in a list). */
export async function getFollowedIds(viewerId: string | null | undefined, ids: string[]) {
  if (!viewerId || ids.length === 0) return new Set<string>();
  const supabase = await createClient();
  const { data } = await supabase
    .from("follows")
    .select("following_id")
    .eq("follower_id", viewerId)
    .in("following_id", ids);
  return new Set((data ?? []).map((row) => row.following_id));
}

// ---------------------------------------------------------------------------
// Activity feed
// ---------------------------------------------------------------------------
export const FEED_PAGE_SIZE = 30;

const EVENT_COLUMNS = `
      id, type, created_at, actor_id,
      actor:profiles!activity_events_actor_id_fkey ( username, display_name, avatar_url, is_demo ),
      target:profiles!activity_events_target_user_id_fkey ( username, display_name ),
      fragrance:fragrances!activity_events_fragrance_id_fkey ( slug, name, image_url, concentration, release_year, brand:brands!inner ( name ), family:fragrance_families ( slug ) ),
      entry:user_fragrances!activity_events_user_fragrance_id_fkey ( status, rating ),
      review:reviews!activity_events_review_id_fkey ( id, body, language, translations:review_translations ( target_language, translated_body ) ),
      list:lists!activity_events_list_id_fkey ( id, title ),
      log:diary_logs!activity_events_diary_log_id_fkey ( rating, note )
    ` as const;

export async function getFeed(beforeId?: number) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc("feed_events", { page_size: FEED_PAGE_SIZE, before_id: beforeId ?? undefined })
    .select(EVENT_COLUMNS);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export type FeedEvent = Awaited<ReturnType<typeof getFeed>>[number];

export const FEED_SCOPES = ["following", "community"] as const;
export type FeedScope = (typeof FEED_SCOPES)[number];
/** Feed filters, each mapped to the event types it shows. */
export const FEED_KINDS = {
  all: null,
  reviews: ["review"],
  collections: ["diary_entry", "favorite"],
  ratings: ["rating"],
  lists: ["list"],
  wears: ["diary_log"],
} as const;
export type FeedKind = keyof typeof FEED_KINDS;

/** Feed for a scope (people you follow, or the whole community) and kind. */
export async function getFeedV2({
  scope,
  kind,
  before,
}: {
  scope: FeedScope;
  kind: FeedKind;
  before?: number;
}) {
  const supabase = await createClient();
  const kinds = FEED_KINDS[kind];
  const { data, error } = await supabase
    .rpc("feed_events_v2", {
      p_scope: scope,
      p_kinds: kinds ? [...kinds] : undefined,
      page_size: FEED_PAGE_SIZE,
      before_id: before ?? undefined,
    })
    .select(EVENT_COLUMNS);
  if (error) throw new Error(error.message);
  return (data ?? []) as FeedEvent[];
}

/** How many people the user follows (an empty "following" feed explains itself). */
export async function getFollowingCount(userId: string) {
  const supabase = await createClient();
  const { count } = await supabase
    .from("follows")
    .select("following_id", { count: "exact", head: true })
    .eq("follower_id", userId);
  return count ?? 0;
}

/** Same person doing the same thing several times in a row, within a few hours. */
const GROUPABLE = new Set(["rating", "diary_entry", "diary_log", "favorite", "fragrance_like"]);
const GROUP_WINDOW_MS = 12 * 60 * 60 * 1000;

export type FeedRow = { kind: "single"; event: FeedEvent } | { kind: "group"; events: FeedEvent[] };

/**
 * Collapses runs of the same actor doing the same groupable thing ("Ana rated
 * 6 fragrances") so one busy evening does not bury everyone else.
 */
export function groupFeed(events: FeedEvent[]): FeedRow[] {
  const rows: FeedRow[] = [];
  for (const event of events) {
    const last = rows.at(-1);
    const lastEvent = last?.kind === "group" ? last.events[0] : last?.event;
    const sameStatus = (a: FeedEvent, b: FeedEvent) =>
      a.type !== "diary_entry" || a.entry?.status === b.entry?.status;
    if (
      last &&
      lastEvent &&
      GROUPABLE.has(event.type) &&
      event.actor_id === lastEvent.actor_id &&
      event.type === lastEvent.type &&
      sameStatus(event, lastEvent) &&
      Date.parse(lastEvent.created_at) - Date.parse(event.created_at) < GROUP_WINDOW_MS
    ) {
      if (last.kind === "group") last.events.push(event);
      else rows[rows.length - 1] = { kind: "group", events: [last.event, event] };
    } else {
      rows.push({ kind: "single", event });
    }
  }
  return rows;
}

/** Activity filters on a profile, each mapped to the event types it covers. */
export const ACTIVITY_FILTERS = {
  all: null,
  collection: ["diary_entry"],
  diary: ["diary_log"],
  ratings: ["rating"],
  reviews: ["review"],
  lists: ["list"],
  likes: ["fragrance_like", "review_like", "list_like"],
  favorites: ["favorite"],
  follows: ["follow"],
} as const;
export type ActivityFilter = keyof typeof ACTIVITY_FILTERS;

/** One user's own activity, newest first. RLS hides private subjects. */
export async function getUserActivity(
  userId: string,
  { filter = "all", beforeId }: { filter?: ActivityFilter; beforeId?: number } = {},
) {
  const supabase = await createClient();
  let query = supabase.from("activity_events").select(EVENT_COLUMNS).eq("actor_id", userId);
  const types = ACTIVITY_FILTERS[filter];
  if (types) query = query.in("type", [...types]);
  if (beforeId) query = query.lt("id", beforeId);
  const { data, error } = await query.order("id", { ascending: false }).limit(FEED_PAGE_SIZE);
  if (error) throw new Error(error.message);
  return data ?? [];
}
