import { createClient } from "@supabase/supabase-js";
import type { MetadataRoute } from "next";

import { hasPublishedJournal } from "@/features/journal/queries";
import { routing } from "@/i18n/routing";
import { getSupabaseConfig, siteUrl } from "@/lib/env";
import type { Database } from "@/types/database";

// Regenerate at most once an hour.
export const revalidate = 3600;

const PAGE = 1000;
// A single sitemap file may list up to 50,000 URLs.
const MAX_URLS = 50000;

function entry(
  path: string,
  lastModified?: string | null,
  priority = 0.5,
): MetadataRoute.Sitemap[number] {
  return {
    url: `${siteUrl}/${routing.defaultLocale}${path}`,
    lastModified: lastModified ? new Date(lastModified) : undefined,
    priority,
    alternates: {
      languages: Object.fromEntries(routing.locales.map((l) => [l, `${siteUrl}/${l}${path}`])),
    },
  };
}

/** Public pages only: catalogue, houses, perfumers, public lists, profiles and the Journal. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = [
    entry("", null, 1),
    entry("/discover", null, 0.9),
    entry("/fragrances", null, 0.9),
    entry("/brands", null, 0.7),
    entry("/lists", null, 0.7),
    // Hidden from navigation until it has a real story, so left out until then too.
    ...((await hasPublishedJournal()) ? [entry("/journal", null, 0.8)] : []),
    entry("/rankings", null, 0.8),
    entry("/privacy", null, 0.1),
    entry("/terms", null, 0.1),
    entry("/cookies", null, 0.1),
  ];

  const config = getSupabaseConfig();
  if (!config) return pages;

  // Anonymous client (no cookies): only public data, exactly what search engines see.
  const supabase = createClient<Database>(config.url, config.publishableKey, {
    auth: { persistSession: false },
  });
  // The Data API returns at most 1,000 rows per request, so each table is
  // read page by page (ordered by primary key so pages never overlap).
  async function all<T>(
    query: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
  ): Promise<T[]> {
    const rows: T[] = [];
    for (let from = 0; from < MAX_URLS; from += PAGE) {
      const { data, error } = await query(from, from + PAGE - 1);
      if (error || !data) break;
      rows.push(...data);
      if (data.length < PAGE) break;
    }
    return rows;
  }

  const [fragrances, brands, perfumers, lists, profiles, articles] = await Promise.all([
    all((a, b) => supabase.from("fragrances").select("slug, updated_at").order("id").range(a, b)),
    all((a, b) => supabase.from("brands").select("slug, updated_at").order("id").range(a, b)),
    all((a, b) => supabase.from("perfumers").select("slug").order("id").range(a, b)),
    all((a, b) =>
      supabase
        .from("lists")
        .select("id, updated_at, author:profiles!lists_user_id_fkey!inner ( is_demo )")
        .eq("is_public", true)
        .eq("author.is_demo", false)
        .gt("item_count", 0)
        .order("id")
        .range(a, b),
    ),
    all((a, b) =>
      supabase
        .from("profiles")
        .select("username, updated_at")
        .eq("is_demo", false)
        .eq("is_test", false)
        .order("id")
        .range(a, b),
    ),
    all((a, b) =>
      supabase
        .from("news_articles")
        .select("slug, updated_at")
        .eq("status", "published")
        .eq("is_demo", false)
        .order("id")
        .range(a, b),
    ),
  ]);

  return [
    ...pages,
    ...fragrances.map((f) => entry(`/fragrances/${f.slug}`, f.updated_at, 0.8)),
    ...brands.map((b) => entry(`/brands/${b.slug}`, b.updated_at, 0.6)),
    ...perfumers.map((p) => entry(`/perfumers/${p.slug}`, null, 0.4)),
    ...lists.map((l) => entry(`/lists/${l.id}`, l.updated_at, 0.5)),
    ...profiles.map((p) => entry(`/${p.username}`, p.updated_at, 0.3)),
    ...articles.map((a) => entry(`/journal/${a.slug}`, a.updated_at, 0.7)),
  ];
}
