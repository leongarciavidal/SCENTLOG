"use server";

import { refreshAfterChange, revalidateFragrances } from "@/lib/revalidate";
import { z } from "zod";

import { isRateLimited } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";

import { layeringSchema, type LayeringInput } from "./schemas";

const uuid = z.uuid();

async function session() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, userId: data?.claims?.sub ?? null };
}

export type SaveLayeringResult =
  | { ok: true; id: string }
  | { ok: false; error: string; field?: "title" | "description" | "application" | "items" };

/** The fragrances of a layering: their pages list it (with its likes). */
async function fragrancesOf(
  supabase: Awaited<ReturnType<typeof session>>["supabase"],
  layeringId: string,
): Promise<string[]> {
  const { data } = await supabase
    .from("layering_items")
    .select("fragrance_id")
    .eq("layering_id", layeringId);
  return (data ?? []).map((row) => row.fragrance_id);
}

/** Creates (no id) or replaces a layering. The database validates it again. */
export async function saveLayering(
  id: string | null,
  input: LayeringInput,
): Promise<SaveLayeringResult> {
  if (id !== null && !uuid.safeParse(id).success) return { ok: false, error: "unknown" };
  const parsed = layeringSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue?.path[0];
    return {
      ok: false,
      error: issue?.message ?? "unknown",
      field:
        field === "title" || field === "description" || field === "application" ? field : "items",
    };
  }

  const { supabase, userId } = await session();
  if (!userId) return { ok: false, error: "sessionExpired" };

  const value = parsed.data;
  // When editing, fragrances taken out of the layering must drop it too.
  const before = id ? await fragrancesOf(supabase, id) : [];
  const { data, error } = await supabase.rpc("save_layering", {
    // null creates a new layering (the generated type does not model nullable args).
    p_id: id as string,
    p_title: value.title,
    p_description: value.description,
    p_application: value.application,
    p_is_public: value.isPublic,
    p_fragrance_ids: value.items.map((i) => i.fragranceId),
    p_percentages: value.items.map((i) => i.percentage),
  });
  if (error || !data) {
    if (isRateLimited(error)) return { ok: false, error: "rateLimited" };
    console.error("[layering] save", error?.code, error?.message);
    return { ok: false, error: error?.code === "22023" ? "layeringPercentages" : "unknown" };
  }
  await revalidateFragrances([...new Set([...before, ...value.items.map((i) => i.fragranceId)])]);
  return { ok: true, id: data };
}

export async function deleteLayering(id: string): Promise<{ ok: boolean; username?: string }> {
  if (!uuid.safeParse(id).success) return { ok: false };
  const { supabase, userId } = await session();
  if (!userId) return { ok: false };
  const fragranceIds = await fragrancesOf(supabase, id);
  const [{ data: profile }, { error }] = await Promise.all([
    supabase.from("profiles").select("username").eq("id", userId).single(),
    supabase.from("layerings").delete().eq("id", id).eq("user_id", userId),
  ]);
  if (error) return { ok: false };
  await revalidateFragrances(fragranceIds);
  return { ok: true, username: profile?.username };
}

export async function setLayeringLike(id: string, like: boolean): Promise<{ ok: boolean }> {
  if (!uuid.safeParse(id).success) return { ok: false };
  const { supabase, userId } = await session();
  if (!userId) return { ok: false };
  const { error } = like
    ? await supabase.from("layering_likes").insert({ user_id: userId, layering_id: id })
    : await supabase.from("layering_likes").delete().eq("user_id", userId).eq("layering_id", id);
  if (error && error.code !== "23505") return { ok: false };
  await revalidateFragrances(await fragrancesOf(supabase, id));
  return { ok: true };
}

export async function setLayeringSave(id: string, save: boolean): Promise<{ ok: boolean }> {
  if (!uuid.safeParse(id).success) return { ok: false };
  const { supabase, userId } = await session();
  if (!userId) return { ok: false };
  const { error } = save
    ? await supabase.from("layering_saves").insert({ user_id: userId, layering_id: id })
    : await supabase.from("layering_saves").delete().eq("user_id", userId).eq("layering_id", id);
  if (error && error.code !== "23505") return { ok: false };
  refreshAfterChange();
  return { ok: true };
}
