import "server-only";

import { createClient } from "@/lib/supabase/server";

type Named = { slug: string; name_en: string; name_es: string | null; count: number };

export type WrappedYear = {
  year: number;
  added: number;
  wishlisted: number;
  discovered: number;
  rated: number;
  rating_avg: number | null;
  reviews: number;
  review_chars: number;
  wears: number;
  wear_days: number;
  worn_distinct: number;
  lists: number;
  months: number[];
  brands: { slug: string; name: string; count: number }[];
  families: Named[];
  notes: Named[];
  most_worn: { id: string; count: number }[];
  best_rated: { id: string; rating: number }[];
  first_added: string | null;
  last_added: string | null;
  top_occasion: string | null;
};

/** The signed-in user's year (their own diary only; null when signed out or on error). */
export async function getWrappedYear(year: number): Promise<WrappedYear | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("wrapped_year", { p_year: year });
  if (error) {
    console.error("[wrapped] year", error.code, error.message);
    return null;
  }
  if (!data) return null;
  const w = data as unknown as WrappedYear;
  return {
    ...w,
    rating_avg: w.rating_avg === null ? null : Number(w.rating_avg),
    best_rated: w.best_rated.map((b) => ({ ...b, rating: Number(b.rating) })),
  };
}

/** Years in which the signed-in user logged anything, newest first. */
export async function getWrappedYears(): Promise<number[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("wrapped_years");
  if (error) {
    console.error("[wrapped] years", error.code, error.message);
    return [];
  }
  return data ?? [];
}

/** How much a year holds: below this, Wrapped explains what it needs instead. */
export const WRAPPED_MIN_ACTIONS = 5;
export const wrappedActions = (w: WrappedYear) => w.added + w.rated + w.reviews + w.wears;
