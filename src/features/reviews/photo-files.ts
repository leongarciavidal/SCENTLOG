import "server-only";

import type { createClient } from "@/lib/supabase/server";

import { PHOTO_BUCKET } from "./photos";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * Removes every stored file of a review. Called before the review row is
 * deleted (the rows themselves go with it in cascade).
 */
export async function removeReviewPhotoFiles(supabase: Supabase, reviewId: string) {
  const { data: photos } = await supabase
    .from("review_photos")
    .select("path, thumb_path")
    .eq("review_id", reviewId);
  const paths = (photos ?? []).flatMap((photo) => [photo.path, photo.thumb_path]);
  if (paths.length) await supabase.storage.from(PHOTO_BUCKET).remove(paths);
}
