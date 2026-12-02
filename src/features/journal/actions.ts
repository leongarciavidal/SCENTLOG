"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { routing, type Locale } from "@/i18n/routing";
import { text, toFieldErrors, type FormState } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";

import { NEWS_CATEGORIES, NEWS_STATUSES, slugify, type NewsStatus } from "./categories";

/*
 * Journal admin actions. Every write goes through the signed-in admin's own
 * session, so the database (RLS + is_admin()) is the real gatekeeper; the
 * check below only gives a clean error early.
 */

const uuid = z.uuid();

function asLocale(value: string): Locale {
  return (routing.locales as readonly string[]).includes(value)
    ? (value as Locale)
    : routing.defaultLocale;
}

async function adminSession() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub ?? null;
  if (!userId) return { supabase, ok: false as const };
  const { data: isAdmin } = await supabase.rpc("is_admin");
  return { supabase, ok: isAdmin === true };
}

function revalidateJournal() {
  revalidatePath("/", "layout");
}

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: "tooLong" })
    .transform((v) => (v === "" ? null : v));

const optionalUrl = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .refine((v) => v === null || /^https?:\/\/\S+$/.test(v), { error: "urlInvalid" });

const articleSchema = z.object({
  slug: z.string().trim().max(120, { error: "tooLong" }),
  category: z.enum(NEWS_CATEGORIES.map((c) => c.value) as [string, ...string[]], {
    error: "required",
  }),
  title_es: optionalText(200),
  title_en: optionalText(200),
  excerpt_es: optionalText(400),
  excerpt_en: optionalText(400),
  body_es: optionalText(20000),
  body_en: optionalText(20000),
  source_name: optionalText(120),
  source_url: optionalUrl,
});

type ArticleField = keyof z.input<typeof articleSchema> | "fragrances" | "brands";

/** One slug per line or separated by commas. */
function slugList(value: string) {
  return [
    ...new Set(
      value
        .split(/[\s,]+/)
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean),
    ),
  ].slice(0, 30);
}

/** Creates or updates a story (it keeps its current status). */
export async function saveArticle(
  localeValue: string,
  articleId: string | null,
  _prev: FormState<ArticleField>,
  formData: FormData,
): Promise<FormState<ArticleField>> {
  const locale = asLocale(localeValue);
  const fields: ArticleField[] = [
    "slug",
    "category",
    "title_es",
    "title_en",
    "excerpt_es",
    "excerpt_en",
    "body_es",
    "body_en",
    "source_name",
    "source_url",
    "fragrances",
    "brands",
  ];
  const values = Object.fromEntries(fields.map((f) => [f, text(formData, f)])) as Record<
    ArticleField,
    string
  >;

  const parsed = articleSchema.safeParse(values);
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };
  const data = parsed.data;

  if (!data.title_es && !data.title_en) {
    return { status: "error", fieldErrors: { title_es: "required" }, values };
  }
  const slug = slugify(data.slug || data.title_es || data.title_en || "");
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
    return { status: "error", fieldErrors: { slug: "slugInvalid" }, values };
  }

  const { supabase, ok } = await adminSession();
  if (!ok) return { status: "error", formError: "sessionExpired", values };

  // Catalogue links: only fragrances and houses that really exist.
  const fragranceSlugs = slugList(values.fragrances);
  const brandSlugs = slugList(values.brands);
  const [fragrances, brands] = await Promise.all([
    fragranceSlugs.length
      ? supabase.from("fragrances").select("id, slug").in("slug", fragranceSlugs)
      : { data: [] as { id: string; slug: string }[] },
    brandSlugs.length
      ? supabase.from("brands").select("id, slug").in("slug", brandSlugs)
      : { data: [] as { id: string; slug: string }[] },
  ]);
  const fragranceRows = fragrances.data ?? [];
  const brandRows = brands.data ?? [];
  if (fragranceRows.length !== fragranceSlugs.length) {
    return { status: "error", fieldErrors: { fragrances: "unknownSlugs" }, values };
  }
  if (brandRows.length !== brandSlugs.length) {
    return { status: "error", fieldErrors: { brands: "unknownSlugs" }, values };
  }

  const row = {
    slug,
    category: data.category as (typeof NEWS_CATEGORIES)[number]["value"],
    title_es: data.title_es,
    title_en: data.title_en,
    excerpt_es: data.excerpt_es,
    excerpt_en: data.excerpt_en,
    body_es: data.body_es,
    body_en: data.body_en,
    source_name: data.source_name,
    source_url: data.source_url,
  };

  let id = articleId;
  if (id) {
    if (!uuid.safeParse(id).success) return { status: "error", formError: "unknown", values };
    const { error } = await supabase.from("news_articles").update(row).eq("id", id);
    if (error) return articleError(error, values);
  } else {
    const { data: created, error } = await supabase
      .from("news_articles")
      .insert(row)
      .select("id")
      .single();
    if (error || !created) return articleError(error, values);
    id = created.id;
  }

  // Replace the links with the submitted set.
  await Promise.all([
    supabase.from("news_article_fragrances").delete().eq("article_id", id),
    supabase.from("news_article_brands").delete().eq("article_id", id),
  ]);
  await Promise.all([
    fragranceRows.length
      ? supabase
          .from("news_article_fragrances")
          .insert(fragranceRows.map((f) => ({ article_id: id, fragrance_id: f.id })))
      : null,
    brandRows.length
      ? supabase
          .from("news_article_brands")
          .insert(brandRows.map((b) => ({ article_id: id, brand_id: b.id })))
      : null,
  ]);

  revalidateJournal();
  if (!articleId) redirect(`/${locale}/admin/journal/${id}?saved=1`);
  return { status: "success", success: "articleSaved", values };
}

function articleError(
  error: { code?: string; message?: string } | null,
  values: Partial<Record<ArticleField, string>>,
): FormState<ArticleField> {
  if (error?.code === "23505") {
    const field: ArticleField = error.message?.includes("source_url") ? "source_url" : "slug";
    return { status: "error", fieldErrors: { [field]: "alreadyUsed" }, values };
  }
  if (error?.code === "23514" && error.message?.includes("complete_when_published")) {
    return { status: "error", formError: "incompleteForPublish", values };
  }
  console.error("[journal] save", error?.code, error?.message);
  return { status: "error", formError: "unknown", values };
}

export type StatusActionState = { error?: "incompleteForPublish" | "unknown" | "sessionExpired" };

/** Moves a story through the workflow (pending → approved → published …). */
export async function setArticleStatus(
  articleId: string,
  status: NewsStatus,
  _prev: StatusActionState,
): Promise<StatusActionState> {
  if (!uuid.safeParse(articleId).success || !NEWS_STATUSES.includes(status)) {
    return { error: "unknown" };
  }
  const { supabase, ok } = await adminSession();
  if (!ok) return { error: "sessionExpired" };

  const { error } = await supabase
    .from("news_articles")
    .update({ status, ...(status === "published" ? {} : { is_featured: false }) })
    .eq("id", articleId);
  if (error) {
    if (error.code === "23514") return { error: "incompleteForPublish" };
    console.error("[journal] status", error.code, error.message);
    return { error: "unknown" };
  }
  revalidateJournal();
  return {};
}

/** Marks a published story as the homepage lead (only one at a time). */
export async function setArticleFeatured(articleId: string, featured: boolean): Promise<void> {
  if (!uuid.safeParse(articleId).success) return;
  const { supabase, ok } = await adminSession();
  if (!ok) return;
  if (featured) {
    await supabase.from("news_articles").update({ is_featured: false }).eq("is_featured", true);
  }
  await supabase.from("news_articles").update({ is_featured: featured }).eq("id", articleId);
  revalidateJournal();
}

/** Deletes a story permanently (the form asks for confirmation first). */
export async function deleteArticle(localeValue: string, articleId: string): Promise<void> {
  const locale = asLocale(localeValue);
  if (!uuid.safeParse(articleId).success) return;
  const { supabase, ok } = await adminSession();
  if (!ok) return;
  await supabase.from("news_articles").delete().eq("id", articleId);
  revalidateJournal();
  redirect(`/${locale}/admin/journal`);
}

// ---------------------------------------------------------------------------
// Sources
// ---------------------------------------------------------------------------

const sourceSchema = z.object({
  name: z.string().trim().min(1, { error: "required" }).max(80, { error: "tooLong" }),
  homepage_url: z
    .string()
    .trim()
    .refine((v) => /^https:\/\/\S+$/.test(v), { error: "urlInvalid" }),
  feed_url: optionalUrl.refine((v) => v === null || v.startsWith("https://"), {
    error: "urlInvalid",
  }),
  language: z.enum(["en", "es", "fr", "it", "de"]),
  terms_url: optionalUrl.refine((v) => v === null || v.startsWith("https://"), {
    error: "urlInvalid",
  }),
  terms_checked_on: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v))
    .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), { error: "dateInvalid" }),
  terms_notes: optionalText(1000),
});

type SourceField = keyof z.input<typeof sourceSchema> | "is_active";

export async function saveSource(
  sourceId: string | null,
  _prev: FormState<SourceField>,
  formData: FormData,
): Promise<FormState<SourceField>> {
  const fields: SourceField[] = [
    "name",
    "homepage_url",
    "feed_url",
    "language",
    "terms_url",
    "terms_checked_on",
    "terms_notes",
  ];
  const values = Object.fromEntries(fields.map((f) => [f, text(formData, f)])) as Record<
    SourceField,
    string
  >;
  const parsed = sourceSchema.safeParse(values);
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };

  const isActive = formData.get("is_active") === "on";
  if (isActive && (!parsed.data.terms_checked_on || !parsed.data.feed_url)) {
    return { status: "error", fieldErrors: { is_active: "termsRequired" }, values };
  }

  const { supabase, ok } = await adminSession();
  if (!ok) return { status: "error", formError: "sessionExpired", values };

  const row = { ...parsed.data, is_active: isActive };
  const { error } = sourceId
    ? uuid.safeParse(sourceId).success
      ? await supabase.from("news_sources").update(row).eq("id", sourceId)
      : { error: { code: "invalid", message: "bad id" } }
    : await supabase.from("news_sources").insert(row);
  if (error) {
    if (error.code === "23505") {
      return { status: "error", fieldErrors: { feed_url: "alreadyUsed" }, values };
    }
    console.error("[journal] source", error.code, error.message);
    return { status: "error", formError: "unknown", values };
  }
  revalidatePath("/", "layout");
  return { status: "success", success: "sourceSaved", values: sourceId ? values : {} };
}
