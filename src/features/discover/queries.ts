import "server-only";

import { unstable_cache } from "next/cache";

import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import { FRAGRANCE_CARD_COLUMNS, type FragranceCardData } from "@/features/fragrances/queries";

/** A ranked fragrance with the number behind its rank (people, reviews…). */
export type Signal = { fragrance: FragranceCardData; n: number; prev?: number };
export type RisingBrand = { slug: string; name: string; n: number; prev: number };

export type DiscoverSignals = {
  week: Signal[];
  rising: Signal[];
  reviewed: Signal[];
  collected: Signal[];
  gems: Signal[];
  brands: RisingBrand[];
};

type RawSignal = { id: string; n: number; prev?: number };
type RawSignals = Record<Exclude<keyof DiscoverSignals, "brands">, RawSignal[]> & {
  brands: RisingBrand[];
};

const EMPTY: DiscoverSignals = {
  week: [],
  rising: [],
  reviewed: [],
  collected: [],
  gems: [],
  brands: [],
};

/**
 * Community signals (authentic accounts, public activity only), with the
 * cards for every fragrance they mention fetched in a single second query.
 */
/**
 * Community aggregates are the same for every visitor and change slowly, so
 * they are computed at most every few minutes (anonymous client, no cookies:
 * nothing personal can end up in the shared cache). Errors are not cached.
 */
const cachedSignals = unstable_cache(
  async (limit: number) => {
    const { data, error } = await createPublicClient().rpc("discover_signals", { p_limit: limit });
    if (error) throw new Error(`${error.code} ${error.message}`);
    return data;
  },
  ["discover-signals-v1"],
  { revalidate: 300 },
);

const cachedFacets = unstable_cache(
  async () => {
    const { data, error } = await createPublicClient().rpc("discover_facets");
    if (error) throw new Error(`${error.code} ${error.message}`);
    return data;
  },
  ["discover-facets-v1"],
  { revalidate: 600 },
);

export async function getDiscoverSignals(limit = 10): Promise<DiscoverSignals> {
  let data: Awaited<ReturnType<typeof cachedSignals>> | null = null;
  try {
    data = await cachedSignals(limit);
  } catch (error) {
    console.error("[discover] signals", error);
  }
  if (!data) return EMPTY;
  const raw = data as unknown as RawSignals;
  const lists = ["week", "rising", "reviewed", "collected", "gems"] as const;
  const ids = [...new Set(lists.flatMap((key) => raw[key].map((row) => row.id)))];
  const cards = await getCardsById(ids);
  const pick = (rows: RawSignal[]) =>
    rows.flatMap((row) => {
      const fragrance = cards.get(row.id);
      return fragrance ? [{ fragrance, n: row.n, prev: row.prev }] : [];
    });
  return {
    week: pick(raw.week),
    rising: pick(raw.rising),
    reviewed: pick(raw.reviewed),
    collected: pick(raw.collected),
    gems: pick(raw.gems),
    brands: raw.brands,
  };
}

export async function getCardsById(ids: string[]) {
  if (ids.length === 0) return new Map<string, FragranceCardData>();
  const supabase = await createClient();
  const { data } = await supabase.from("fragrances").select(FRAGRANCE_CARD_COLUMNS).in("id", ids);
  return new Map((data ?? []).map((f) => [f.id, f as FragranceCardData]));
}

type Named = { slug: string; name_en: string; name_es: string | null; count: number };
export type DiscoverFacets = {
  families: Named[];
  notes: Named[];
  countries: { code: string; brands: number; fragrances: number }[];
  concentrations: { code: string; count: number }[];
  wear: Record<"spring" | "summer" | "autumn" | "winter" | "day" | "night", number>;
};

export async function getDiscoverFacets(): Promise<DiscoverFacets | null> {
  try {
    return (await cachedFacets()) as unknown as DiscoverFacets;
  } catch (error) {
    console.error("[discover] facets", error);
    return null;
  }
}

export type Recommendation = {
  fragrance: FragranceCardData;
  seed: FragranceCardData | null;
  reason: "note" | "family" | "brand" | "accord";
  /** Note or family name ({ name_en, name_es }), accord slug, or null for a house. */
  trait: { slug: string; name_en: string; name_es: string | null } | null;
};

/**
 * Recommendations from the signed-in user's own ratings, collection and top
 * four. `seeds` is how many of their fragrances feed them: below 3 the list
 * is empty and the page explains what is missing.
 */
export async function getRecommendations(
  userId: string | undefined,
  limit = 10,
): Promise<{ items: Recommendation[]; seeds: number } | null> {
  if (!userId) return null;
  const supabase = await createClient();
  const [recs, seeds] = await Promise.all([
    supabase.rpc("recommend_fragrances", { p_limit: limit }),
    supabase.rpc("recommendation_seed_count"),
  ]);
  if (recs.error) console.error("[discover] recommendations", recs.error.message);
  const rows = recs.data ?? [];
  if (rows.length === 0) return { items: [], seeds: seeds.data ?? 0 };
  const ids = [
    ...new Set(rows.flatMap((row) => [row.fragrance_id, row.seed_id]).filter(Boolean)),
  ] as string[];
  const slugs = (reason: string) => [
    ...new Set(rows.filter((r) => r.reason === reason && r.reason_slug).map((r) => r.reason_slug)),
  ];
  const [cards, notes, families] = await Promise.all([
    getCardsById(ids),
    slugs("note").length
      ? supabase.from("notes").select("slug, name_en, name_es").in("slug", slugs("note"))
      : { data: [] },
    slugs("family").length
      ? supabase
          .from("fragrance_families")
          .select("slug, name_en, name_es")
          .in("slug", slugs("family"))
      : { data: [] },
  ]);
  const names = new Map(
    [...(notes.data ?? []), ...(families.data ?? [])].map((row) => [row.slug, row]),
  );
  const items = rows.flatMap((row) => {
    const fragrance = cards.get(row.fragrance_id);
    if (!fragrance) return [];
    const reason = row.reason as Recommendation["reason"];
    const slug = row.reason_slug;
    return [
      {
        fragrance,
        seed: (row.seed_id && cards.get(row.seed_id)) || null,
        reason,
        trait:
          !slug || reason === "brand"
            ? null
            : reason === "accord"
              ? { slug, name_en: slug, name_es: null }
              : (names.get(slug) ?? null),
      },
    ];
  });
  return { items, seeds: seeds.data ?? 0 };
}
