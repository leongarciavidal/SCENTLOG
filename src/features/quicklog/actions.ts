"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { rateFragrance } from "@/features/ratings/actions";
import { isValidRating } from "@/features/ratings/scale";
import { saveReview } from "@/features/reviews/actions";
import { isRateLimited } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

/**
 * Quick Log: log a fragrance from anywhere without opening its page.
 *
 * It does not have its own tables. It writes exactly what the fragrance page
 * writes, through the same paths:
 *   - a diary_logs row (the "log"; its trigger adds the activity event),
 *   - the rating through rate_fragrance (same as the rating widget),
 *   - the review through saveReview (same as the review editor).
 */

export type QuickResult = {
  id: string;
  slug: string;
  name: string;
  concentration: Database["public"]["Enums"]["fragrance_concentration"];
  release_year: number | null;
  image_url: string | null;
  brand_name: string;
  family_slug: string | null;
};

/** Name + brand search, typo tolerant, ranked; at most 8 results. */
export async function quickSearch(query: string): Promise<QuickResult[]> {
  const q = query.slice(0, 100).trim();
  if (q.length < 2) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("quick_search_fragrances", {
    p_query: q,
    p_limit: 8,
  });
  if (error) {
    console.error("[quicklog] search", error.code, error.message);
    return [];
  }
  return (data ?? []) as QuickResult[];
}

export type QuickStatus = {
  signedIn: boolean;
  rating: number | null;
  hasReview: boolean;
  loggedToday: boolean;
};

/** What the user already has for this fragrance (to prefill and avoid overwriting). */
export async function quickLogStatus(fragranceId: string, today: string): Promise<QuickStatus> {
  const empty = { signedIn: false, rating: null, hasReview: false, loggedToday: false };
  if (!z.uuid().safeParse(fragranceId).success) return empty;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return empty;
  const [{ data: entry }, { data: review }, { data: log }] = await Promise.all([
    supabase
      .from("user_fragrances")
      .select("rating")
      .eq("user_id", userId)
      .eq("fragrance_id", fragranceId)
      .maybeSingle(),
    supabase
      .from("reviews")
      .select("id")
      .eq("user_id", userId)
      .eq("fragrance_id", fragranceId)
      .maybeSingle(),
    supabase
      .from("diary_logs")
      .select("id")
      .eq("user_id", userId)
      .eq("fragrance_id", fragranceId)
      .eq("worn_on", /^\d{4}-\d{2}-\d{2}$/.test(today) ? today : "1900-01-01")
      .limit(1)
      .maybeSingle(),
  ]);
  return {
    signedIn: true,
    rating: entry?.rating ?? null,
    hasReview: Boolean(review),
    loggedToday: Boolean(log),
  };
}

const quickLogSchema = z.object({
  fragranceId: z.uuid(),
  wornOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((value) => {
      const date = new Date(`${value}T00:00:00Z`);
      return (
        !Number.isNaN(date.getTime()) &&
        date.getTime() <= Date.now() + 24 * 60 * 60 * 1000 &&
        date.getUTCFullYear() >= 1900
      );
    }),
  rating: z
    .number()
    .nullable()
    .refine((value) => value === null || isValidRating(value)),
  review: z.string().trim().max(10000),
});

export type QuickLogInput = z.input<typeof quickLogSchema>;
export type QuickLogResult =
  | { ok: true; logId: string; reviewSkipped: boolean }
  | {
      ok: false;
      error: "sessionExpired" | "rateLimited" | "invalid" | "reviewTooLong" | "unknown";
    };

export async function quickLog(input: QuickLogInput): Promise<QuickLogResult> {
  const parsed = quickLogSchema.safeParse(input);
  if (!parsed.success) {
    const tooLong = parsed.error.issues.some((issue) => issue.path[0] === "review");
    return { ok: false, error: tooLong ? "reviewTooLong" : "invalid" };
  }
  const { fragranceId, wornOn, rating, review } = parsed.data;

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return { ok: false, error: "sessionExpired" };

  // A double click (or a retry after a slow network) must not log twice:
  // reuse a log of the same fragrance and day written in the last minute.
  const { data: recent } = await supabase
    .from("diary_logs")
    .select("id")
    .eq("user_id", userId)
    .eq("fragrance_id", fragranceId)
    .eq("worn_on", wornOn)
    .gte("created_at", new Date(Date.now() - 60_000).toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  let logId = recent?.id ?? null;
  if (logId) {
    if (rating !== null) {
      await supabase.from("diary_logs").update({ rating }).eq("id", logId).eq("user_id", userId);
    }
  } else {
    const { data, error } = await supabase
      .from("diary_logs")
      .insert({ user_id: userId, fragrance_id: fragranceId, worn_on: wornOn, rating })
      .select("id")
      .single();
    if (error || !data) {
      if (error && isRateLimited(error)) return { ok: false, error: "rateLimited" };
      console.error("[quicklog] log", error?.code, error?.message);
      return { ok: false, error: "unknown" };
    }
    logId = data.id;
  }

  if (rating !== null) {
    const rated = await rateFragrance(fragranceId, rating);
    if (!rated.ok) console.error("[quicklog] rating failed");
  }

  // Never replace a review the user already wrote: that one is edited on
  // the fragrance page.
  let reviewSkipped = false;
  if (review) {
    const { data: existing } = await supabase
      .from("reviews")
      .select("id")
      .eq("user_id", userId)
      .eq("fragrance_id", fragranceId)
      .maybeSingle();
    if (existing) {
      reviewSkipped = true;
    } else {
      const form = new FormData();
      form.set("body", review);
      const saved = await saveReview(fragranceId, { status: "idle" }, form);
      if (saved.status === "error") {
        if (saved.formError === "rateLimited") return { ok: false, error: "rateLimited" };
        console.error("[quicklog] review", saved.formError, saved.fieldErrors);
        reviewSkipped = true;
      }
    }
  }

  revalidatePath("/", "layout");
  return { ok: true, logId, reviewSkipped };
}
