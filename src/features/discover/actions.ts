"use server";

import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

export type InstantResults = {
  fragrances: {
    slug: string;
    name: string;
    brand_name: string;
    concentration: Database["public"]["Enums"]["fragrance_concentration"];
    release_year: number | null;
    image_url: string | null;
    family_slug: string | null;
  }[];
  brands: { slug: string; name: string; country: string | null; fragrances: number }[];
  notes: { slug: string; name_en: string; name_es: string | null }[];
};

const NONE: InstantResults = { fragrances: [], brands: [], notes: [] };

/**
 * Instant search for Discover: fragrances, houses and notes in one round trip
 * (three parallel typo-tolerant lookups). Public catalogue data only.
 */
export async function instantSearch(query: string): Promise<InstantResults> {
  const q = String(query ?? "")
    .slice(0, 100)
    .trim();
  if (q.length < 2) return NONE;
  const supabase = await createClient();
  const [fragrances, brands, notes] = await Promise.all([
    supabase.rpc("quick_search_fragrances", { p_query: q, p_limit: 6 }),
    supabase.rpc("quick_search_brands", { p_query: q, p_limit: 3 }),
    supabase.rpc("quick_search_notes", { p_query: q, p_limit: 4 }),
  ]);
  for (const r of [fragrances, brands, notes])
    if (r.error) console.error("[discover] instant search", r.error.code, r.error.message);
  return {
    fragrances: (fragrances.data ?? []).map((f) => ({
      slug: f.slug,
      name: f.name,
      brand_name: f.brand_name,
      concentration: f.concentration,
      release_year: f.release_year,
      image_url: f.image_url,
      family_slug: f.family_slug,
    })),
    brands: brands.data ?? [],
    notes: notes.data ?? [],
  };
}
