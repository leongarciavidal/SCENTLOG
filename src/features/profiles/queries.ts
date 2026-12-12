import "server-only";

import { cache } from "react";

import { createClient } from "@/lib/supabase/server";

/** Public profile by username (usernames are stored lower-case). */
export const getProfileByUsername = cache(async (username: string) => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select(
      "id, username, display_name, bio, location, avatar_url, created_at, is_founder, is_demo, banner_path, banner_position_x, banner_position_y",
    )
    .eq("username", username.toLowerCase())
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
});

export type ProfileStats = {
  /** Fragrances owned ("Lo tengo"). */
  collection: number;
  /** Owned fragrances added this calendar year. */
  thisYear: number;
  wishlist: number;
  reviews: number;
  /** Fragrances rated in the collection/diary entries. */
  ratings: number;
  lists: number;
  /** Diary logs (wears / tries). */
  diary: number;
  followers: number;
  following: number;
};

/**
 * Counters for a profile, all read from the database. Row Level Security
 * applies: visitors never count private entries, logs or lists.
 */
export const getProfileStats = cache(async (userId: string): Promise<ProfileStats> => {
  const supabase = await createClient();
  const count = { count: "exact", head: true } as const;
  const yearStart = `${new Date().getUTCFullYear()}-01-01`;
  const entries = () => supabase.from("user_fragrances").select("id", count).eq("user_id", userId);

  const results = await Promise.all([
    entries().eq("status", "owned"),
    entries().eq("status", "owned").gte("added_on", yearStart),
    entries().eq("status", "wishlist"),
    supabase.from("reviews").select("id", count).eq("user_id", userId),
    entries().not("rating", "is", null),
    supabase.from("lists").select("id", count).eq("user_id", userId),
    supabase.from("diary_logs").select("id", count).eq("user_id", userId),
    supabase.from("follows").select("follower_id", count).eq("following_id", userId),
    supabase.from("follows").select("following_id", count).eq("follower_id", userId),
  ]);
  const [collection, thisYear, wishlist, reviews, ratings, lists, diary, followers, following] =
    results.map((r) => r.count ?? 0);
  return {
    collection,
    thisYear,
    wishlist,
    reviews,
    ratings,
    lists,
    diary,
    followers,
    following,
  };
});

/** The four favourite fragrances, in order. */
export async function getProfileFavorites(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("profile_favorites")
    .select(
      "position, fragrance:fragrances ( id, slug, name, concentration, release_year, image_url, brand:brands ( name ), family:fragrance_families ( slug ) )",
    )
    .eq("user_id", userId)
    .order("position");
  return data ?? [];
}

type TasteNamed = { slug: string; name_en: string; name_es: string | null; count: number };
export type ProfileTaste = {
  statuses: Record<"owned" | "tested" | "wishlist" | "finished", number>;
  rated: number;
  rating_avg: number | null;
  rating_dist: number[];
  families: TasteNamed[];
  notes: TasteNamed[];
  accords: { slug: string; count: number }[];
  brands: { slug: string; name: string; count: number }[];
  segments: Record<"designer" | "niche" | "middle_eastern" | "mass" | "unknown", number>;
  last_active: string | null;
};

/**
 * What a user's diary says about their taste (public entries; the owner also
 * sees their private ones). One database call; counts only.
 */
export async function getProfileTaste(userId: string): Promise<ProfileTaste | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("profile_taste", { p_user_id: userId });
  if (error) {
    console.error("[profiles] taste", error.code, error.message);
    return null;
  }
  const taste = data as unknown as ProfileTaste;
  return { ...taste, rating_avg: taste.rating_avg === null ? null : Number(taste.rating_avg) };
}
