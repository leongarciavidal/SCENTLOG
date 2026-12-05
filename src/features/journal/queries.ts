import "server-only";

import { createClient as createAnonClient } from "@supabase/supabase-js";
import { cache } from "react";

import { FRAGRANCE_CARD_COLUMNS } from "@/features/fragrances/queries";
import { getSupabaseConfig } from "@/lib/env";
import type { QueryResult } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";

import type { NewsCategory, NewsStatus } from "./categories";

/** Columns for cards and lists (no body). */
export const ARTICLE_CARD_COLUMNS = `
  id, slug, status, category, is_featured, is_demo, ai_assisted,
  title_en, title_es, excerpt_en, excerpt_es,
  source_name, published_at, created_at
` as const;

type ServerClient = Awaited<ReturnType<typeof createClient>>;

function cards(supabase: ServerClient) {
  return supabase.from("news_articles").select(ARTICLE_CARD_COLUMNS, { count: "exact" });
}

export type ArticleCardData = NonNullable<Awaited<ReturnType<typeof cards>>["data"]>[number];

export const JOURNAL_PAGE_SIZE = 12;

/**
 * Whether the Journal has at least one real published story. Navigation hides
 * the section until then, so visitors never land on an empty page. Public data
 * read without cookies and cached for 5 minutes, so it adds no per-page query.
 */
export const hasPublishedJournal = cache(async (): Promise<boolean> => {
  const config = getSupabaseConfig();
  if (!config) return false;
  const supabase = createAnonClient(config.url, config.publishableKey, {
    auth: { persistSession: false },
    global: {
      fetch: (input, init) => fetch(input, { ...init, next: { revalidate: 300 } }),
    },
  });
  const { data, error } = await supabase
    .from("news_articles")
    .select("id")
    .eq("status", "published")
    .eq("is_demo", false)
    .limit(1);
  return !error && (data?.length ?? 0) > 0;
});

/** Homepage block: the latest featured story plus the most recent others. */
export async function getJournalHighlights(
  secondary = 4,
): Promise<{ featured: ArticleCardData | null; others: ArticleCardData[] }> {
  if (!getSupabaseConfig()) return { featured: null, others: [] };
  const supabase = await createClient();

  const [featured, latest] = await Promise.all([
    cards(supabase)
      .eq("status", "published")
      .eq("is_featured", true)
      .order("published_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    cards(supabase)
      .eq("status", "published")
      .order("published_at", { ascending: false })
      .limit(secondary + 1),
  ]);

  const items = latest.data ?? [];
  const lead = featured.data ?? items[0] ?? null;
  return {
    featured: lead,
    others: items.filter((a) => a.id !== lead?.id).slice(0, secondary),
  };
}

/** /journal: published stories, newest first, optionally by category. */
export async function getPublishedArticles({
  category,
  page,
}: {
  category: NewsCategory | null;
  page: number;
}): Promise<QueryResult<{ items: ArticleCardData[]; total: number; pageCount: number }>> {
  if (!getSupabaseConfig()) return { status: "unconfigured" };
  const from = (page - 1) * JOURNAL_PAGE_SIZE;

  let query = cards(await createClient())
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .range(from, from + JOURNAL_PAGE_SIZE - 1);
  if (category) query = query.eq("category", category);

  const { data, error, count } = await query;
  if (error) return { status: "error", message: error.message };
  const total = count ?? data.length;
  return {
    status: "ok",
    data: { items: data, total, pageCount: Math.ceil(total / JOURNAL_PAGE_SIZE) },
  };
}

/**
 * One story with its catalogue links. RLS returns unpublished stories only
 * to admins, so callers decide what to show from `status`.
 */
export const getArticleBySlug = cache(async (slug: string) => {
  if (!getSupabaseConfig()) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("news_articles")
    .select(
      `${ARTICLE_CARD_COLUMNS}, body_en, body_es, source_url, source_published_at, updated_at,
       fragrances:news_article_fragrances ( fragrance:fragrances ( ${FRAGRANCE_CARD_COLUMNS} ) ),
       brands:news_article_brands ( brand:brands ( id, name, slug ) )`,
    )
    .eq("slug", slug)
    .maybeSingle();
  return data;
});

export type ArticleDetail = NonNullable<Awaited<ReturnType<typeof getArticleBySlug>>>;

/** "More from the Journal": same category first, then anything recent. */
export async function getRelatedArticles(
  article: { id: string; category: NewsCategory },
  limit = 3,
): Promise<ArticleCardData[]> {
  if (!getSupabaseConfig()) return [];
  const supabase = await createClient();
  const [same, recent] = await Promise.all([
    cards(supabase)
      .eq("status", "published")
      .eq("category", article.category)
      .neq("id", article.id)
      .order("published_at", { ascending: false })
      .limit(limit),
    cards(supabase)
      .eq("status", "published")
      .neq("id", article.id)
      .order("published_at", { ascending: false })
      .limit(limit),
  ]);
  const seen = new Set<string>();
  return [...(same.data ?? []), ...(recent.data ?? [])]
    .filter((a) => (seen.has(a.id) ? false : (seen.add(a.id), true)))
    .slice(0, limit);
}

/** Published stories that mention a fragrance or a house (for their pages). */
export async function getArticlesMentioning(
  target: { fragranceId: string } | { brandId: string },
  limit = 3,
): Promise<ArticleCardData[]> {
  if (!getSupabaseConfig()) return [];
  const supabase = await createClient();
  const link =
    "fragranceId" in target
      ? supabase
          .from("news_article_fragrances")
          .select("article_id")
          .eq("fragrance_id", target.fragranceId)
      : supabase.from("news_article_brands").select("article_id").eq("brand_id", target.brandId);
  const { data: links } = await link.limit(50);
  const ids = (links ?? []).map((l) => l.article_id);
  if (ids.length === 0) return [];
  const { data } = await cards(supabase)
    .eq("status", "published")
    .in("id", ids)
    .order("published_at", { ascending: false })
    .limit(limit);
  return data ?? [];
}

// ---------------------------------------------------------------------------
// Admin (RLS only returns rows to admins; pages also check is_admin)
// ---------------------------------------------------------------------------

export async function getAdminArticles(status: NewsStatus | null) {
  const supabase = await createClient();
  let query = supabase
    .from("news_articles")
    .select(`${ARTICLE_CARD_COLUMNS}, source_url, updated_at`)
    .order("created_at", { ascending: false })
    .limit(200);
  if (status) query = query.eq("status", status);
  const { data } = await query;
  return data ?? [];
}

export async function getAdminStatusCounts(): Promise<Record<NewsStatus, number>> {
  const supabase = await createClient();
  const { data } = await supabase.from("news_articles").select("status").limit(5000);
  const counts: Record<NewsStatus, number> = {
    pending: 0,
    approved: 0,
    published: 0,
    rejected: 0,
    archived: 0,
  };
  for (const row of data ?? []) counts[row.status] += 1;
  return counts;
}

export async function getAdminArticle(id: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("news_articles")
    .select(
      `*, fragrances:news_article_fragrances ( fragrance:fragrances ( id, slug, name, brand:brands!inner ( name ) ) ),
       brands:news_article_brands ( brand:brands ( id, name, slug ) )`,
    )
    .eq("id", id)
    .maybeSingle();
  return data;
}

export async function getNewsSources() {
  const supabase = await createClient();
  const { data } = await supabase.from("news_sources").select("*").order("name");
  return data ?? [];
}

export async function getFetchLogs(limit = 50) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("news_fetch_logs")
    .select("*, source:news_sources ( name )")
    .order("started_at", { ascending: false })
    .limit(limit);
  return data ?? [];
}
