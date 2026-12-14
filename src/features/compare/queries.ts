import "server-only";

import { cache } from "react";

import { createClient } from "@/lib/supabase/server";

/**
 * Everything the comparison shows, for up to four fragrances, in ONE query:
 * brand, family, perfumers, the note pyramid, accords and the stored rating
 * and review aggregates. Nothing is computed from other users' rows here.
 */
const COMPARE_COLUMNS = `
  id, slug, name, concentration, release_year, image_url, gender, accords,
  rating_avg, rating_count, review_count, demo_rating_avg, demo_rating_count,
  brand:brands!inner ( slug, name ),
  family:fragrance_families ( slug, name_en, name_es ),
  perfumers:fragrance_perfumers ( perfumer:perfumers ( slug, name ) ),
  notes:fragrance_notes ( layer, position, note:notes ( slug, name_en, name_es ) )
` as const;

async function load(slugs: readonly string[]) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("fragrances")
    .select(COMPARE_COLUMNS)
    .in("slug", [...slugs]);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export type CompareFragrance = Awaited<ReturnType<typeof load>>[number];

/**
 * The fragrances in the order of the URL. Slugs that do not exist are left
 * out (the page says how many); a fragrance never appears twice.
 */
export const getCompareFragrances = cache(
  async (slugs: readonly string[]): Promise<CompareFragrance[]> => {
    if (slugs.length === 0) return [];
    const rows = await load(slugs);
    const bySlug = new Map(rows.map((row) => [row.slug, row]));
    const seen = new Set<string>();
    const ordered: CompareFragrance[] = [];
    for (const slug of slugs) {
      const row = bySlug.get(slug);
      if (!row || seen.has(row.id)) continue;
      seen.add(row.id);
      ordered.push(row);
    }
    return ordered;
  },
);
