"use server";

import { z } from "zod";

import { createAdminClient } from "@/lib/supabase/admin";

import { isTranslationLanguage } from "./languages";
import { isTranslationConfigured, translateReview } from "./provider";

export type TranslationResponse =
  | { status: "done"; text: string }
  | { status: "same" } // the review is already in that language
  | { status: "pending" } // another request is translating it right now
  | { status: "unavailable" }; // not configured, failed or unknown review

const MAX_ATTEMPTS = 3;
const STALE_PENDING_MS = 2 * 60_000; // a claim older than this was abandoned
const RETRY_FAILED_MS = 10 * 60_000; // wait before retrying a failed one

/**
 * Returns the stored translation of a review, creating it once if needed.
 *
 * Abuse-proof by design: the text is always read from the database (never
 * from the client), only site languages are accepted, and each
 * (review, language) pair is translated at most once (plus a few retries
 * after failures). Concurrency: the first request inserts a 'pending' row
 * (primary key review_id + language); simultaneous requests see it and wait.
 */
export async function requestReviewTranslation(
  reviewId: string,
  targetLanguage: string,
): Promise<TranslationResponse> {
  if (!z.uuid().safeParse(reviewId).success || !isTranslationLanguage(targetLanguage)) {
    return { status: "unavailable" };
  }
  const db = createAdminClient();
  if (!db || !isTranslationConfigured()) return { status: "unavailable" };

  const { data: review } = await db
    .from("reviews")
    .select("id, body, language")
    .eq("id", reviewId)
    .maybeSingle();
  if (!review) return { status: "unavailable" };
  if (review.language === targetLanguage) return { status: "same" };

  // 1. Already stored (or being made)?
  const { data: existing } = await db
    .from("review_translations")
    .select("status, translated_body, attempts, updated_at")
    .eq("review_id", reviewId)
    .eq("target_language", targetLanguage)
    .maybeSingle();

  if (existing?.status === "done" && existing.translated_body) {
    return { status: "done", text: existing.translated_body };
  }

  // 2. Claim the work: insert a pending row, or take over a stale/failed one.
  let claimed = false;
  if (!existing) {
    const { data } = await db
      .from("review_translations")
      .upsert(
        { review_id: reviewId, target_language: targetLanguage, status: "pending" },
        { onConflict: "review_id,target_language", ignoreDuplicates: true },
      )
      .select("review_id");
    claimed = (data ?? []).length > 0;
  } else {
    const age = Date.now() - new Date(existing.updated_at).getTime();
    const canRetry =
      (existing.status === "pending" && age > STALE_PENDING_MS) ||
      (existing.status === "failed" && existing.attempts < MAX_ATTEMPTS && age > RETRY_FAILED_MS);
    if (canRetry) {
      // Conditional update: only one concurrent request can win it.
      const { data } = await db
        .from("review_translations")
        .update({ status: "pending" })
        .eq("review_id", reviewId)
        .eq("target_language", targetLanguage)
        .eq("status", existing.status)
        .eq("updated_at", existing.updated_at)
        .select("review_id");
      claimed = (data ?? []).length > 0;
    } else if (existing.status === "failed") {
      return { status: "unavailable" };
    }
  }
  if (!claimed) return { status: "pending" };

  // 3. Translate (only the claim owner gets here).
  console.info("[translations] translating", reviewId, "→", targetLanguage);
  try {
    const result = await translateReview(review.body, targetLanguage);
    if (!review.language) {
      await db.from("reviews").update({ language: result.sourceLanguage }).eq("id", reviewId);
    }
    if (result.sourceLanguage === targetLanguage) {
      // Nothing to store: the original is shown for this language.
      await db
        .from("review_translations")
        .delete()
        .eq("review_id", reviewId)
        .eq("target_language", targetLanguage);
      return { status: "same" };
    }
    await db
      .from("review_translations")
      .update({
        status: "done",
        translated_body: result.translation,
        source_language: result.sourceLanguage,
        model: result.model,
        error: null,
      })
      .eq("review_id", reviewId)
      .eq("target_language", targetLanguage);
    return { status: "done", text: result.translation };
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    console.error("[translations]", reviewId, targetLanguage, message);
    await db
      .from("review_translations")
      .update({
        status: "failed",
        attempts: (existing?.attempts ?? 0) + 1,
        error: message.slice(0, 1000),
      })
      .eq("review_id", reviewId)
      .eq("target_language", targetLanguage);
    return { status: "unavailable" };
  }
}
