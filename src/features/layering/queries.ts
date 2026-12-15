import "server-only";

import { cache } from "react";

import { FRAGRANCE_CARD_COLUMNS } from "@/features/fragrances/queries";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";

/** Columns for a layering card: author and the composition in order. */
const LAYERING_COLUMNS = `
  id, title, description, application, is_public, item_count, like_count, save_count,
  created_at, updated_at, user_id,
  author:profiles!layerings_user_id_fkey ( username, display_name, avatar_url ),
  items:layering_items ( position, percentage,
    fragrance:fragrances!inner ( id, slug, name, concentration, image_url,
      brand:brands!inner ( slug, name ), family:fragrance_families ( slug ) ) )
` as const;

type ServerClient = Awaited<ReturnType<typeof createClient>>;
function layerings(supabase: ServerClient) {
  return supabase
    .from("layerings")
    .select(LAYERING_COLUMNS)
    .order("position", { referencedTable: "layering_items" });
}

export type LayeringData = NonNullable<Awaited<ReturnType<typeof layerings>>["data"]>[number];

/** A layering by id, or null when it does not exist or is private to someone else (RLS). */
export const getLayeringById = cache(async (id: string) => {
  const { data, error } = await layerings(await createClient())
    .eq("id", id)
    .maybeSingle();
  if (error && error.code !== "22P02") throw new Error(error.message);
  return data ?? null;
});

/** Full fragrance cards for a layering's detail page. */
export async function getLayeringFragrances(layeringId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("layering_items")
    .select(`position, percentage, fragrance:fragrances!inner ( ${FRAGRANCE_CARD_COLUMNS} )`)
    .eq("layering_id", layeringId)
    .order("position");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getPopularLayerings(limit = 6) {
  const { data } = await layerings(await createClient())
    .eq("is_public", true)
    .order("like_count", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  return data ?? [];
}

export async function getRecentLayerings(limit = 12) {
  const { data } = await layerings(await createClient())
    .eq("is_public", true)
    .order("created_at", { ascending: false })
    .limit(limit);
  return data ?? [];
}

/** A member's layerings (their private ones too when they are the viewer — RLS decides). */
export async function getUserLayerings(userId: string, limit = 48) {
  const { data } = await layerings(await createClient())
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return data ?? [];
}

/** Layerings the viewer saved (saves are private, so only the viewer's own). */
export async function getSavedLayerings(userId: string, limit = 48) {
  const supabase = await createClient();
  const { data: saves } = await supabase
    .from("layering_saves")
    .select("layering_id, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  const ids = (saves ?? []).map((s) => s.layering_id);
  if (ids.length === 0) return [];
  const { data } = await layerings(supabase).in("id", ids);
  const order = new Map(ids.map((id, i) => [id, i]));
  return (data ?? []).sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
}

/** Public layerings that use a fragrance (for its page). */
export async function getLayeringsWithFragrance(fragranceId: string, limit = 6) {
  const supabase = createPublicClient();
  const { data: rows } = await supabase
    .from("layering_items")
    .select("layering_id")
    .eq("fragrance_id", fragranceId)
    .limit(200);
  const ids = [...new Set((rows ?? []).map((r) => r.layering_id))];
  if (ids.length === 0) return [];
  const { data } = await layerings(supabase)
    .in("id", ids)
    .eq("is_public", true)
    .order("like_count", { ascending: false })
    .limit(limit);
  return data ?? [];
}

/** Whether the viewer liked / saved a layering. */
export async function getViewerLayeringState(layeringId: string, userId: string | null) {
  if (!userId) return { liked: false, saved: false };
  const supabase = await createClient();
  const [like, save] = await Promise.all([
    supabase
      .from("layering_likes")
      .select("layering_id")
      .eq("layering_id", layeringId)
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("layering_saves")
      .select("layering_id")
      .eq("layering_id", layeringId)
      .eq("user_id", userId)
      .maybeSingle(),
  ]);
  return { liked: Boolean(like.data), saved: Boolean(save.data) };
}

/** A fragrance by id for the creator's "start with this one" link. */
export async function getLayeringSeed(fragranceId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("fragrances")
    .select("id, slug, name, concentration, brand:brands!inner ( name )")
    .eq("id", fragranceId)
    .maybeSingle();
  return data ?? null;
}
