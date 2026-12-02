import type { Database } from "@/types/database";

export type NewsCategory = Database["public"]["Enums"]["news_category"];
export type NewsStatus = Database["public"]["Enums"]["news_status"];

/** Category ↔ URL slug (?category=new-releases). Order = tab order. */
export const NEWS_CATEGORIES: { value: NewsCategory; slug: string }[] = [
  { value: "new_releases", slug: "new-releases" },
  { value: "industry", slug: "industry" },
  { value: "trends", slug: "trends" },
  { value: "niche", slug: "niche" },
  { value: "ingredients", slug: "ingredients" },
  { value: "events", slug: "events" },
];

export const NEWS_STATUSES: NewsStatus[] = [
  "pending",
  "approved",
  "published",
  "rejected",
  "archived",
];

export function categoryFromSlug(slug: string | undefined | null): NewsCategory | null {
  return NEWS_CATEGORIES.find((c) => c.slug === slug)?.value ?? null;
}

export function slugForCategory(category: NewsCategory): string {
  return NEWS_CATEGORIES.find((c) => c.value === category)?.slug ?? category;
}

/** URL-safe slug from a headline ("Nuevo lanzamiento: Ámbar" → "nuevo-lanzamiento-ambar"). */
export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100)
    .replace(/-+$/g, "");
}
