import "server-only";

import { refresh, revalidatePath } from "next/cache";

import { routing } from "@/i18n/routing";
import { createPublicClient } from "@/lib/supabase/public";

/**
 * What to refresh after a member changes something.
 *
 * Public pages (fragrances, houses, perfumers, legal pages) are cached and
 * served without running a server function; they refresh on their own every
 * few minutes (ISR). Purging the whole site after every like or wear log
 * would throw that cache away constantly, so actions only:
 *  - re-render what the member is looking at (`refresh`), and
 *  - drop the cached page of the one fragrance whose public data changed.
 * Personal pages (profiles, feed, settings…) are rendered on every visit, so
 * they are always up to date.
 */
export function refreshAfterChange() {
  refresh();
}

/** Drops the cached pages (every language) of one fragrance, then refreshes. */
export async function revalidateFragrance(fragranceId: string) {
  await revalidateFragrances([fragranceId]);
}

/** Same for several fragrances (e.g. the ones in a layering). */
export async function revalidateFragrances(fragranceIds: string[]) {
  if (fragranceIds.length > 0) {
    const { data } = await createPublicClient()
      .from("fragrances")
      .select("slug")
      .in("id", fragranceIds);
    for (const { slug } of data ?? []) {
      for (const locale of routing.locales) revalidatePath(`/${locale}/fragrances/${slug}`);
    }
  }
  refresh();
}

/** Same, for the fragrance a review belongs to (its likes and comments are shown there). */
export async function revalidateReviewFragrance(reviewId: string) {
  const { data } = await createPublicClient()
    .from("reviews")
    .select("fragrance_id")
    .eq("id", reviewId)
    .maybeSingle();
  if (data) await revalidateFragrance(data.fragrance_id);
  else refresh();
}
