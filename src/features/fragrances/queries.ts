import "server-only";

import { connection } from "next/server";
import { cache } from "react";

import { getSupabaseConfig } from "@/lib/env";
import type { QueryResult } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";

import { normalizeSearch, type CatalogueParams } from "./search-params";

/** Columns needed to render a FragranceCard. */
export const FRAGRANCE_CARD_COLUMNS = `
  id, slug, name, concentration, release_year, image_url, rating_avg, rating_count, review_count, created_at,
  demo_rating_avg, demo_rating_count,
  brand:brands!inner ( name, slug ),
  family:fragrance_families ( slug, name_en, name_es )
` as const;

type ServerClient = Awaited<ReturnType<typeof createClient>>;

/**
 * Base query for fragrance cards. Deliberately synchronous: Supabase query
 * builders are "thenable", so returning one from an async function would run
 * the query before filters could be added.
 */
function cards(supabase: ServerClient) {
  return supabase.from("fragrances").select(FRAGRANCE_CARD_COLUMNS, { count: "exact" });
}

export type FragranceCardData = NonNullable<Awaited<ReturnType<typeof cards>>["data"]>[number];

// ---------------------------------------------------------------------------
// Homepage
// ---------------------------------------------------------------------------

/** Fragrances for the homepage: most logged first, then best rated. */
export async function getFeaturedFragrances(
  limit = 9,
): Promise<QueryResult<{ items: FragranceCardData[]; total: number }>> {
  if (!getSupabaseConfig()) return { status: "unconfigured" };

  const { data, error, count } = await cards(await createClient())
    .order("diary_count", { ascending: false })
    .order("rating_avg", { ascending: false, nullsFirst: false })
    .order("release_year", { ascending: false, nullsFirst: false })
    .limit(limit);

  if (error) return { status: "error", message: error.message };
  return { status: "ok", data: { items: data, total: count ?? data.length } };
}

/**
 * One fragrance picked at random from the whole catalogue (homepage hero).
 * Ordered by id so every position maps to exactly one row. The catalogue size
 * is remembered for a few minutes by the server instance, so most visits need a
 * single query instead of a count followed by the row (one round trip less).
 * Runs on every request: the homepage is rendered dynamically, never cached.
 */
let catalogueSize: { count: number; at: number } | null = null;
const CATALOGUE_SIZE_TTL = 10 * 60 * 1000;

export async function getRandomFragrance(): Promise<FragranceCardData | null> {
  // Different output per request: never prerender or reuse a static render.
  await connection();
  if (!getSupabaseConfig()) return null;
  const supabase = await createClient();
  const pick = async (count: number) => {
    const offset = Math.floor(Math.random() * count);
    const { data } = await supabase
      .from("fragrances")
      .select(FRAGRANCE_CARD_COLUMNS)
      .order("id")
      .range(offset, offset)
      .maybeSingle();
    return data;
  };
  if (catalogueSize && Date.now() - catalogueSize.at < CATALOGUE_SIZE_TTL) {
    const data = await pick(catalogueSize.count);
    // A miss means the catalogue shrank: count again below.
    if (data) return data;
  }
  const { count } = await supabase.from("fragrances").select("id", { count: "exact", head: true });
  if (!count) return null;
  catalogueSize = { count, at: Date.now() };
  return pick(count);
}

// ---------------------------------------------------------------------------
// Catalogue search
// ---------------------------------------------------------------------------
export const CATALOGUE_PAGE_SIZE = 24;

/** Escapes LIKE wildcards so user input is matched literally. */
function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export async function searchCatalogue(
  params: CatalogueParams,
  /** Ids the caller already knows (a brand page), so no lookup is needed. */
  known: { brandId?: string } = {},
): Promise<QueryResult<{ items: FragranceCardData[]; total: number; pageCount: number }>> {
  if (!getSupabaseConfig()) return { status: "unconfigured" };
  const supabase = await createClient();

  // Filters by slug are resolved to ids first (small lookups, all indexed).
  const luxury = params.segment === "luxury";
  const [
    family,
    brand,
    noteIds,
    segmentBrands,
    line,
    privateLines,
    collection,
    countryBrands,
    wearIds,
  ] = await Promise.all([
    params.family
      ? supabase.from("fragrance_families").select("id").eq("slug", params.family).maybeSingle()
      : null,
    params.brand && !known.brandId
      ? supabase.from("brands").select("id").eq("slug", params.brand).maybeSingle()
      : known.brandId
        ? { data: { id: known.brandId } }
        : null,
    params.note ? fragranceIdsWithNote(params.note) : null,
    params.segment && !luxury
      ? supabase.from("brands").select("id").eq("segment", params.segment)
      : null,
    params.line
      ? supabase.from("fragrances").select("id").eq("slug", params.line).maybeSingle()
      : null,
    // Private (prestige) house lines: the "luxury" category, kept out of "designer".
    luxury || params.segment === "designer"
      ? supabase.from("brand_lines").select("id").eq("tier", "private")
      : null,
    params.collection
      ? supabase.from("brand_lines").select("id").eq("slug", params.collection).maybeSingle()
      : null,
    params.country ? supabase.from("brands").select("id").eq("country", params.country) : null,
    params.season || params.time
      ? supabase.rpc("fragrances_for_wear", { p_season: params.season, p_time: params.time })
      : null,
  ]);

  const empty = { status: "ok" as const, data: { items: [], total: 0, pageCount: 0 } };
  if (
    (params.family && !family?.data) ||
    (params.brand && !brand?.data) ||
    (params.line && !line?.data) ||
    (params.collection && !collection?.data)
  )
    return empty;
  if (noteIds && noteIds.length === 0) return empty;
  const segmentBrandIds = segmentBrands ? (segmentBrands.data ?? []).map((b) => b.id) : null;
  if (segmentBrandIds && segmentBrandIds.length === 0) return empty;
  const countryBrandIds = countryBrands ? (countryBrands.data ?? []).map((b) => b.id) : null;
  if (countryBrandIds && countryBrandIds.length === 0) return empty;
  const wearFragranceIds = wearIds ? ((wearIds.data ?? []) as string[]) : null;
  if (wearFragranceIds && wearFragranceIds.length === 0) return empty;
  const privateLineIds = privateLines ? (privateLines.data ?? []).map((l) => l.id) : null;
  if (luxury && (!privateLineIds || privateLineIds.length === 0)) return empty;

  let query = cards(supabase);
  // Every word must appear (in any order): "y edp", "terre hermes parfum".
  const words = normalizeSearch(params.q).split(/\s+/).filter(Boolean).slice(0, 6);
  for (const word of words) {
    const w = escapeLike(word);
    // Single letters ("y" in "YSL Y") only match as whole words.
    query =
      word.length === 1
        ? query.or(`search_text.ilike.${w} %,search_text.ilike.% ${w} %`)
        : query.ilike("search_text", `%${w}%`);
  }
  if (family?.data) query = query.eq("family_id", family.data.id);
  if (brand?.data) query = query.eq("brand_id", brand.data.id);
  if (line?.data) query = query.or(`id.eq.${line.data.id},parent_id.eq.${line.data.id}`);
  if (params.concentration) query = query.eq("concentration", params.concentration);
  if (noteIds) query = query.in("id", noteIds);
  if (segmentBrandIds) query = query.in("brand_id", segmentBrandIds);
  if (collection?.data) query = query.eq("brand_line_id", collection.data.id);
  if (luxury && privateLineIds) query = query.in("brand_line_id", privateLineIds);
  if (params.segment === "designer" && privateLineIds && privateLineIds.length > 0)
    query = query.or(`brand_line_id.is.null,brand_line_id.not.in.(${privateLineIds.join(",")})`);
  if (params.accord) query = query.contains("accords", [params.accord]);
  if (params.gender) query = query.eq("gender", params.gender);
  if (countryBrandIds) query = query.in("brand_id", countryBrandIds);
  if (wearFragranceIds) query = query.in("id", wearFragranceIds);

  switch (params.sort) {
    case "rating":
      query = query
        .order("rating_avg", { ascending: false, nullsFirst: false })
        .order("rating_count", { ascending: false });
      break;
    case "reviews":
      query = query
        .order("review_count", { ascending: false })
        .order("rating_count", { ascending: false });
      break;
    case "newest":
      query = query.order("release_year", { ascending: false, nullsFirst: false });
      break;
    case "added":
      query = query.order("created_at", { ascending: false });
      break;
    case "az":
      query = query.order("name");
      break;
    default:
      query = query
        .order("diary_count", { ascending: false })
        .order("rating_avg", { ascending: false, nullsFirst: false });
  }
  // Stable tie-breaker so pagination never repeats or skips items.
  query = query.order("id");

  const from = (params.page - 1) * CATALOGUE_PAGE_SIZE;
  const { data, error, count } = await query.range(from, from + CATALOGUE_PAGE_SIZE - 1);

  if (error) {
    // Asking for a page beyond the end returns an empty page, not an error.
    if (error.code === "PGRST103") return empty;
    return { status: "error", message: error.message };
  }
  const total = count ?? 0;
  return {
    status: "ok",
    data: { items: data, total, pageCount: Math.ceil(total / CATALOGUE_PAGE_SIZE) },
  };
}

async function fragranceIdsWithNote(noteSlug: string): Promise<string[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("fragrance_notes")
    .select("fragrance_id, note:notes!inner ( slug )")
    .eq("note.slug", noteSlug);
  return [...new Set((data ?? []).map((row) => row.fragrance_id))];
}

/** Options for the catalogue filter selects. */
export const getCatalogueFilterOptions = cache(async () => {
  const supabase = await createClient();
  const [families, brands] = await Promise.all([
    supabase.from("fragrance_families").select("slug, name_en, name_es").order("name_en"),
    supabase.from("brands").select("slug, name").order("name"),
  ]);
  return { families: families.data ?? [], brands: brands.data ?? [] };
});

export const getNoteBySlug = cache(async (slug: string) => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("notes")
    .select("slug, name_en, name_es")
    .eq("slug", slug)
    .maybeSingle();
  return data;
});

// ---------------------------------------------------------------------------
// Fragrance detail
// ---------------------------------------------------------------------------
export const getFragranceBySlug = cache(async (slug: string) => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("fragrances")
    .select(
      `
      id, slug, name, concentration, release_year, image_url, image_credit,
      description_en, description_es, rating_avg, rating_count, rating_dist, review_count, diary_count,
      demo_rating_avg, demo_rating_count,
      parent_id, brand_id, gender, accords, sizes_ml, discontinued,
      data_source, source_url, source_status, source_kind, verified_on, confidence,
      brand:brands!inner ( slug, name, country, segment ),
      line:brand_lines ( slug, name, tier ),
      family:fragrance_families ( slug, name_en, name_es ),
      perfumers:fragrance_perfumers ( perfumer:perfumers ( slug, name ) ),
      notes:fragrance_notes ( layer, position, note:notes ( slug, name_en, name_es ) )
    `,
    )
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
});

export type FragranceDetail = NonNullable<Awaited<ReturnType<typeof getFragranceBySlug>>>;

/**
 * Other concentrations / flankers of the same fragrance: its original
 * (parent), its siblings and its own children.
 */
export async function getRelatedEditions(fragrance: Pick<FragranceDetail, "id" | "parent_id">) {
  const rootId = fragrance.parent_id ?? fragrance.id;
  const { data } = await cards(await createClient())
    .or(`id.eq.${rootId},parent_id.eq.${rootId}`)
    .neq("id", fragrance.id)
    .order("release_year", { ascending: true, nullsFirst: false });
  return data ?? [];
}

export async function getMoreFromBrand(brandId: string, excludeIds: string[], limit = 4) {
  let query = cards(await createClient()).eq("brand_id", brandId);
  if (excludeIds.length > 0) query = query.not("id", "in", `(${excludeIds.join(",")})`);
  const { data } = await query
    .order("diary_count", { ascending: false })
    .order("release_year", { ascending: false, nullsFirst: false })
    .limit(limit);
  return data ?? [];
}

// ---------------------------------------------------------------------------
// Brands & perfumers
// ---------------------------------------------------------------------------
export async function getBrandsWithCounts() {
  const supabase = await createClient();
  // brand_stats is a view (migration 20261201100000) so counts do not depend
  // on Data API aggregates, which hosted projects may have disabled.
  const { data, error } = await supabase
    .from("brand_stats")
    .select("slug, name, country, fragrance_count")
    .order("name");
  if (!error) {
    return (data ?? []).map((brand) => ({
      slug: brand.slug ?? "",
      name: brand.name ?? "",
      country: brand.country,
      count: brand.fragrance_count ?? 0,
    }));
  }

  // Fallback while the view has not been created yet (migration not pushed).
  const fallback = await supabase
    .from("brands")
    .select("slug, name, country, fragrances ( count )")
    .order("name");
  if (fallback.error) throw new Error(`${error.message} / ${fallback.error.message}`);
  return (fallback.data ?? []).map((brand) => ({
    slug: brand.slug,
    name: brand.name,
    country: brand.country,
    count: brand.fragrances[0]?.count ?? 0,
  }));
}

export const getBrandBySlug = cache(async (slug: string) => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("brands")
    .select(
      "id, slug, name, country, founded_year, website_url, logo_url, logo_source, logo_domain, logo_dark_url, segment, description_en, description_es",
    )
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
});

type Facet = { code: string; count: number };

/** Figures for a brand page, computed in one database call (brand_profile). */
export type BrandProfile = {
  fragrance_count: number;
  collection_entries: number;
  collectors: number;
  review_count: number;
  rating_count: number;
  rating_avg: number | null;
  most_popular: string | null;
  first_year: number | null;
  last_year: number | null;
  families: { slug: string; count: number }[];
  concentrations: Facet[];
  genders: Facet[];
  accords: Facet[];
  lines: { slug: string; name: string; count: number }[];
};

export const getBrandProfile = cache(async (slug: string): Promise<BrandProfile | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("brand_profile", { p_slug: slug });
  if (error) throw new Error(error.message);
  if (!data) return null;
  const profile = data as unknown as BrandProfile;
  return {
    ...profile,
    rating_avg: profile.rating_avg === null ? null : Number(profile.rating_avg),
  };
});

/**
 * Shelves for a brand page: most popular, newest releases and a few picks by
 * slug (e.g. the most popular one for the stats). Each shelf only contains
 * fragrances that have the data it is about.
 */
export async function getBrandShelves(brandId: string, limit = 5) {
  const supabase = await createClient();
  const [popular, recent] = await Promise.all([
    cards(supabase)
      .eq("brand_id", brandId)
      .gt("diary_count", 0)
      .order("diary_count", { ascending: false })
      .order("rating_count", { ascending: false })
      .order("id")
      .limit(limit),
    cards(supabase)
      .eq("brand_id", brandId)
      .not("release_year", "is", null)
      .order("release_year", { ascending: false })
      .order("diary_count", { ascending: false })
      .order("id")
      .limit(limit),
  ]);
  return { popular: popular.data ?? [], recent: recent.data ?? [] };
}

export async function getFragranceCardBySlug(slug: string) {
  const { data } = await cards(await createClient())
    .eq("slug", slug)
    .maybeSingle();
  return data;
}

export const getPerfumerBySlug = cache(async (slug: string) => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("perfumers")
    .select("id, slug, name")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
});

export async function getPerfumerFragrances(perfumerId: string) {
  const supabase = await createClient();
  const { data: links } = await supabase
    .from("fragrance_perfumers")
    .select("fragrance_id")
    .eq("perfumer_id", perfumerId);
  const ids = (links ?? []).map((link) => link.fragrance_id);
  if (ids.length === 0) return [];
  const { data } = await cards(await createClient())
    .in("id", ids)
    .order("release_year", { ascending: false, nullsFirst: false });
  return data ?? [];
}

// ---------------------------------------------------------------------------
// Discovery
// ---------------------------------------------------------------------------

/** Most logged fragrances (diary entries of any status). */
export async function getPopularFragrances(limit = 8) {
  const { data } = await cards(await createClient())
    .gt("diary_count", 0)
    .order("diary_count", { ascending: false })
    .order("rating_avg", { ascending: false, nullsFirst: false })
    .limit(limit);
  return data ?? [];
}

/** A house's collections (main and private lines) with how many fragrances each holds. */
export async function getBrandCollections(brandId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("brand_lines")
    .select("slug, name, tier, fragrances(count)")
    .eq("brand_id", brandId)
    .order("tier")
    .order("name");
  return (data ?? [])
    .map((line) => ({
      slug: line.slug,
      name: line.name,
      tier: line.tier,
      count: line.fragrances[0]?.count ?? 0,
    }))
    .filter((line) => line.count > 0);
}

// ---------------------------------------------------------------------------
// Discover: sections fed by demo accounts (always labelled in the UI) and by
// the catalogue itself. Demo scores never mix with the community ones.
// ---------------------------------------------------------------------------

/** Best mean among demo accounts (at least `minVotes` demo ratings), in order. */
export async function getDemoTopRated(limit = 8, minVotes = 3) {
  const supabase = await createClient();
  const { data: ranked } = await supabase.rpc("demo_top_rated", {
    p_min_votes: minVotes,
    p_limit: limit,
  });
  const ids = (ranked ?? []).map((r) => r.fragrance_id);
  if (ids.length === 0) return [];
  const { data } = await cards(supabase).in("id", ids);
  const byId = new Map((data ?? []).map((f) => [f.id, f]));
  return ids.map((id) => byId.get(id)).filter((f): f is FragranceCardData => Boolean(f));
}

/**
 * Hidden gems according to demo accounts: well liked (mean of 4 or more) by
 * only a few of them, away from the big designer houses.
 */
export async function getDemoHiddenGems(limit = 5) {
  const { data } = await cards(await createClient())
    .gte("demo_rating_avg", 4)
    .gte("demo_rating_count", 2)
    .lte("demo_rating_count", 4)
    .eq("rating_count", 0)
    .neq("brand.segment", "designer")
    .not("accords", "eq", "{}")
    .order("demo_rating_avg", { ascending: false })
    .order("demo_rating_count", { ascending: false })
    .order("slug")
    .limit(limit);
  return data ?? [];
}

/** Most recent releases in the catalogue (by release year). */
export async function getRecentReleases(limit = 5) {
  const { data } = await cards(await createClient())
    .not("release_year", "is", null)
    .order("release_year", { ascending: false })
    .order("slug")
    .limit(limit);
  return data ?? [];
}

/** Latest additions to the catalogue (when SCENTLOG added them, not release year). */
export async function getRecentlyAdded(limit = 10) {
  const { data } = await cards(await createClient())
    .order("created_at", { ascending: false })
    .order("id")
    .limit(limit);
  return data ?? [];
}

/** Profiles to visit: real accounts with activity first, then demo ones. */
export async function getDiscoverProfiles(limit = 8) {
  const supabase = await createClient();
  const { data } = await supabase.rpc("discover_profiles", { p_limit: limit });
  return data ?? [];
}

/**
 * Close matches for a search that found nothing word for word (typos such as
 * "aventis" or "creeed"), ranked by the same typo-tolerant search as the
 * quick log. Cards in rank order.
 */
export async function getFuzzyMatches(q: string, limit = 12): Promise<FragranceCardData[]> {
  if (q.trim().length < 2) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("quick_search_fragrances", {
    p_query: q,
    p_limit: limit,
  });
  if (error || !data?.length) return [];
  const ids = data.map((row) => row.id);
  const { data: rows } = await cards(supabase).in("id", ids);
  const byId = new Map((rows ?? []).map((f) => [f.id, f]));
  return ids.map((id) => byId.get(id)).filter((f): f is FragranceCardData => Boolean(f));
}
