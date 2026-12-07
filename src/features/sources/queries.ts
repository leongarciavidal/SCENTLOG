import "server-only";

import { createClient } from "@/lib/supabase/server";

export const SOURCE_FILTERS = [
  "pending",
  "not_found",
  "unresearched",
  "broken",
  "candidates",
  "verified",
] as const;
export type SourceFilter = (typeof SOURCE_FILTERS)[number];

export type SourceRow = {
  id: string;
  slug: string;
  name: string;
  concentration: string;
  brand: { name: string; slug: string };
  source_url: string | null;
  source_status: string | null;
  source_kind: string | null;
  source_candidate_url: string | null;
  source_note: string | null;
  source_http_status: number | null;
  source_checked_at: string | null;
  verified_on: string | null;
};

type Summary = {
  total: number;
  verified: number;
  pending: number;
  not_found: number;
  unresearched: number;
  broken: number;
  candidates: number;
  brands: { slug: string; name: string; total: number; verified: number }[];
};

/** Coverage figures for the admin panel (public catalogue columns only). */
export async function getSourceSummary(): Promise<Summary> {
  const supabase = await createClient();
  const rows: {
    source_status: string | null;
    source_http_status: number | null;
    source_candidate_url: string | null;
    source_url: string | null;
    brand: { slug: string; name: string };
  }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("fragrances")
      .select(
        "source_status, source_http_status, source_candidate_url, source_url, brand:brands!inner(slug, name)",
      )
      .order("id")
      .range(from, from + 999);
    if (error || !data) break;
    rows.push(...data);
    if (data.length < 1000) break;
  }
  const summary: Summary = {
    total: rows.length,
    verified: 0,
    pending: 0,
    not_found: 0,
    unresearched: 0,
    broken: 0,
    candidates: 0,
    brands: [],
  };
  const brands = new Map<string, Summary["brands"][number]>();
  for (const r of rows) {
    if (r.source_status === "verified") summary.verified++;
    else if (r.source_status === "pending") summary.pending++;
    else if (r.source_status === "not_found") summary.not_found++;
    else summary.unresearched++;
    if (r.source_url && r.source_http_status !== null && r.source_http_status !== 200)
      summary.broken++;
    if (r.source_candidate_url) summary.candidates++;
    const b = brands.get(r.brand.slug) ?? { ...r.brand, total: 0, verified: 0 };
    b.total++;
    if (r.source_status === "verified") b.verified++;
    brands.set(r.brand.slug, b);
  }
  summary.brands = [...brands.values()].sort(
    (a, b) => a.verified / a.total - b.verified / b.total || b.total - a.total,
  );
  return summary;
}

/** One page of fragrances for a filter, optionally narrowed by a search term. */
export async function getSourceRows(filter: SourceFilter, search: string | null, page: number) {
  const supabase = await createClient();
  const size = 50;
  let query = supabase
    .from("fragrances")
    .select(
      "id, slug, name, concentration, source_url, source_status, source_kind, source_candidate_url, source_note, source_http_status, source_checked_at, verified_on, brand:brands!inner(name, slug)",
      { count: "exact" },
    );
  if (filter === "unresearched") query = query.is("source_status", null);
  else if (filter === "broken")
    query = query
      .not("source_url", "is", null)
      .not("source_http_status", "is", null)
      .neq("source_http_status", 200);
  else if (filter === "candidates") query = query.not("source_candidate_url", "is", null);
  else query = query.eq("source_status", filter);
  if (search) query = query.ilike("search_text", `%${search.toLowerCase().replace(/[%_]/g, "")}%`);
  const { data, count } = await query.order("slug").range(page * size, page * size + size - 1);
  return { rows: (data ?? []) as SourceRow[], count: count ?? 0, size };
}
