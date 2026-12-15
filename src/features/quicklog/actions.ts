"use server";

import { revalidateFragrance } from "@/lib/revalidate";
import { z } from "zod";

import { removeDiaryEntry } from "@/features/diary/actions";
import { DIARY_STATUSES, type DiaryStatus } from "@/features/diary/schemas";
import { rateFragrance } from "@/features/ratings/actions";
import { isValidRating } from "@/features/ratings/scale";
import { saveReview } from "@/features/reviews/actions";
import { OCCASIONS, wearDetails } from "@/features/logs/schemas";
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
 *   - the review through saveReview (same as the review editor),
 *   - the collection through user_fragrances with status "owned" (same row
 *     the "Add to collection" form on the fragrance page writes).
 *
 * Adding to the collection and logging a use are separate: one never
 * implies the other unless the user picks both.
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
  /** In the signed-in user's collection. */
  owned: boolean;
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
  const rows = data ?? [];
  const owned = new Set<string>();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (userId && rows.length) {
    const { data: entries } = await supabase
      .from("user_fragrances")
      .select("fragrance_id")
      .eq("user_id", userId)
      .eq("status", "owned")
      .in(
        "fragrance_id",
        rows.map((row) => row.id),
      );
    for (const entry of entries ?? []) owned.add(entry.fragrance_id);
  }
  return rows.map((row) => ({ ...row, owned: owned.has(row.id) }));
}

export type QuickStatus = {
  signedIn: boolean;
  rating: number | null;
  hasReview: boolean;
  loggedToday: boolean;
  /** Status of the user's entry for this fragrance, if any ("owned" = in the collection). */
  entryStatus: DiaryStatus | null;
};

/** What the user already has for this fragrance (to prefill and avoid overwriting). */
export async function quickLogStatus(fragranceId: string, today: string): Promise<QuickStatus> {
  const empty = {
    signedIn: false,
    rating: null,
    hasReview: false,
    loggedToday: false,
    entryStatus: null,
  };
  if (!z.uuid().safeParse(fragranceId).success) return empty;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return empty;
  const [{ data: entry }, { data: review }, { data: log }] = await Promise.all([
    supabase
      .from("user_fragrances")
      .select("rating, status")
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
    entryStatus: entry?.status ?? null,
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
  /**
   * One id per submit, made by the browser and used as the log's id: if the
   * same submit reaches the server twice (a retry), it is saved once. A new
   * submit always logs a new wear, so wears can be logged again and again.
   */
  requestId: z.uuid().optional(),
  /** Also put it in the collection (the "both" option). */
  addToCollection: z.boolean().optional(),
  /** Optional wear details (same rules as the log form). */
  details: z
    .object({
      worn_at: wearDetails.worn_at,
      weather: wearDetails.weather,
      temperature_c: wearDetails.temperature_c,
      feelings: wearDetails.feelings,
      occasion: z
        .string()
        .transform((value) => (value === "" ? null : value))
        .refine((value) => value === null || (OCCASIONS as readonly string[]).includes(value)),
    })
    .optional(),
  /** Show the log on the profile. Logs are private unless this is true. */
  share: z.boolean().optional(),
});

export type QuickLogInput = z.input<typeof quickLogSchema>;
export type QuickLogResult =
  | {
      ok: true;
      logId: string;
      reviewSkipped: boolean;
      /** Set when addToCollection was asked for. */
      collection?: { previousStatus: DiaryStatus | null; alreadyOwned: boolean };
    }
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
  const { fragranceId, wornOn, rating, review, addToCollection, requestId, details, share } =
    parsed.data;

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return { ok: false, error: "sessionExpired" };

  // The collection goes first: a rating saved afterwards then lands on the
  // owned entry instead of creating a hidden "tested" one.
  let collection: { previousStatus: DiaryStatus | null; alreadyOwned: boolean } | undefined;
  if (addToCollection) {
    const added = await quickAddToCollection(fragranceId);
    if (!added.ok) return added;
    collection = { previousStatus: added.previousStatus, alreadyOwned: added.alreadyOwned };
  }

  let logId: string;
  const { data, error } = await supabase
    .from("diary_logs")
    .insert({
      ...(requestId ? { id: requestId } : {}),
      user_id: userId,
      fragrance_id: fragranceId,
      worn_on: wornOn,
      rating,
      ...(details ?? {}),
      is_private: !share,
    })
    .select("id")
    .single();
  if (data) {
    logId = data.id;
  } else {
    // The same submit, already saved: reuse it (only if it is this user's).
    const { data: same } =
      error?.code === "23505" && requestId
        ? await supabase
            .from("diary_logs")
            .select("id")
            .eq("id", requestId)
            .eq("user_id", userId)
            .maybeSingle()
        : { data: null };
    if (!same) {
      if (error && isRateLimited(error)) return { ok: false, error: "rateLimited" };
      console.error("[quicklog] log", error?.code, error?.message);
      return { ok: false, error: "unknown" };
    }
    logId = same.id;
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

  await revalidateFragrance(fragranceId);
  return { ok: true, logId, reviewSkipped, collection };
}

// ---------------------------------------------------------------------------
// Collection
// ---------------------------------------------------------------------------

export type QuickCollectionResult =
  | {
      ok: true;
      /** Status before the change (null = no entry), so it can be undone. */
      previousStatus: DiaryStatus | null;
      /** It was already in the collection: nothing changed. */
      alreadyOwned: boolean;
    }
  | { ok: false; error: "sessionExpired" | "rateLimited" | "invalid" | "unknown" };

/**
 * Puts a fragrance in the user's collection ("owned"). It does not log a use.
 *   - no entry → a new owned entry, added today, one bottle;
 *   - a hidden "tested" entry (a rating or review) or a wishlist entry →
 *     becomes owned, keeping its rating, review and notes;
 *   - already owned → nothing changes (one entry per fragrance; the number
 *     of bottles is edited on the fragrance page).
 */
export async function quickAddToCollection(
  fragranceId: string,
  addedOn?: string,
): Promise<QuickCollectionResult> {
  if (!z.uuid().safeParse(fragranceId).success) return { ok: false, error: "invalid" };
  const date = addedOn && /^\d{4}-\d{2}-\d{2}$/.test(addedOn) ? addedOn : undefined;

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return { ok: false, error: "sessionExpired" };

  const { data: entry } = await supabase
    .from("user_fragrances")
    .select("id, status")
    .eq("user_id", userId)
    .eq("fragrance_id", fragranceId)
    .maybeSingle();

  if (entry?.status === "owned") return { ok: true, previousStatus: "owned", alreadyOwned: true };

  if (entry) {
    const { error } = await supabase
      .from("user_fragrances")
      .update({ status: "owned", ...(date ? { added_on: date } : {}) })
      .eq("id", entry.id)
      .eq("user_id", userId);
    if (error) {
      console.error("[quicklog] collection update", error.code, error.message);
      return { ok: false, error: isRateLimited(error) ? "rateLimited" : "unknown" };
    }
    await revalidateFragrance(fragranceId);
    return { ok: true, previousStatus: entry.status, alreadyOwned: false };
  }

  const { error } = await supabase.from("user_fragrances").insert({
    user_id: userId,
    fragrance_id: fragranceId,
    status: "owned",
    quantity: 1,
    ...(date ? { added_on: date } : {}),
  });
  if (error) {
    // Two clicks at once: the unique (user, fragrance) key let only one in.
    if (error.code === "23505") return { ok: true, previousStatus: null, alreadyOwned: true };
    if (isRateLimited(error)) return { ok: false, error: "rateLimited" };
    console.error("[quicklog] collection insert", error.code, error.message);
    return { ok: false, error: "unknown" };
  }
  await revalidateFragrance(fragranceId);
  return { ok: true, previousStatus: null, alreadyOwned: false };
}

/** Undoes quickAddToCollection: restores the status the entry had before. */
export async function undoQuickCollection(
  fragranceId: string,
  previousStatus: DiaryStatus | null,
): Promise<{ ok: boolean }> {
  if (!z.uuid().safeParse(fragranceId).success) return { ok: false };
  if (previousStatus === "owned") return { ok: true };
  // No entry before: remove it (kept as hidden "tested" if it now holds a
  // rating or a review, exactly like "Remove from collection").
  if (previousStatus === null) return removeDiaryEntry(fragranceId);
  if (!(DIARY_STATUSES as readonly string[]).includes(previousStatus)) return { ok: false };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return { ok: false };
  const { error } = await supabase
    .from("user_fragrances")
    .update({ status: previousStatus })
    .eq("user_id", userId)
    .eq("fragrance_id", fragranceId)
    .eq("status", "owned");
  if (error) return { ok: false };
  await revalidateFragrance(fragranceId);
  return { ok: true };
}
