"use server";

import { refreshAfterChange, revalidateFragrance } from "@/lib/revalidate";
import { z } from "zod";

import { sniffImageType } from "@/features/profiles/banner";
import { isRateLimited } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";

import {
  MAX_PHOTOS,
  PHOTO_BUCKET,
  PHOTO_FULL_EDGE,
  PHOTO_MAX_FULL_BYTES,
  PHOTO_MAX_THUMB_BYTES,
  type ReviewPhoto,
} from "./photos";

export type PhotoError =
  "sessionExpired" | "noReview" | "invalid" | "tooLarge" | "tooMany" | "rateLimited" | "unknown";
export type UploadPhotoResult = { ok: true; photo: ReviewPhoto } | { ok: false; error: PhotoError };

const uuid = z.uuid();

async function session() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, userId: data?.claims?.sub ?? null };
}
type Supabase = Awaited<ReturnType<typeof session>>["supabase"];

/**
 * Removes files in the user's folder that no row points at any more: folders
 * of reviews that were deleted (cascades, moderation) and leftovers from an
 * upload that failed halfway. Runs on each upload, scoped to one user.
 */
async function pruneOrphans(supabase: Supabase, userId: string) {
  const storage = supabase.storage.from(PHOTO_BUCKET);
  const { data: folders } = await storage.list(userId, { limit: 1000 });
  if (!folders?.length) return;
  const { data: rows } = await supabase
    .from("review_photos")
    .select("review_id, path, thumb_path")
    .eq("user_id", userId);
  const kept = new Set((rows ?? []).flatMap((row) => [row.path, row.thumb_path]));
  const stale: string[] = [];
  for (const folder of folders) {
    const { data: files } = await storage.list(`${userId}/${folder.name}`, { limit: 100 });
    for (const file of files ?? []) {
      const path = `${userId}/${folder.name}/${file.name}`;
      const ageMs = Date.now() - new Date(file.created_at ?? 0).getTime();
      // Files a few minutes old may belong to an upload still in progress.
      if (!kept.has(path) && ageMs > 10 * 60_000) stale.push(path);
    }
  }
  if (stale.length) await storage.remove(stale);
}

async function readImage(value: FormDataEntryValue | null, maxBytes: number) {
  if (!(value instanceof File) || value.size === 0) return { error: "invalid" as const };
  if (value.size > maxBytes) return { error: "tooLarge" as const };
  // Real type from the first bytes, whatever the browser declared. PNGs are
  // converted in the browser, so only WebP/JPEG are stored.
  const type = sniffImageType(new Uint8Array(await value.slice(0, 16).arrayBuffer()));
  if (type !== "image/webp" && type !== "image/jpeg") return { error: "invalid" as const };
  return { file: value, type, ext: type === "image/webp" ? "webp" : "jpg" };
}

/**
 * Stores one photo (large + thumbnail, already resized in the browser) for
 * the user's review of a fragrance and returns it.
 */
export async function uploadReviewPhoto(
  fragranceId: string,
  formData: FormData,
): Promise<UploadPhotoResult> {
  if (!uuid.safeParse(fragranceId).success) return { ok: false, error: "invalid" };
  const full = await readImage(formData.get("full"), PHOTO_MAX_FULL_BYTES);
  if ("error" in full) return { ok: false, error: full.error! };
  const thumb = await readImage(formData.get("thumb"), PHOTO_MAX_THUMB_BYTES);
  if ("error" in thumb) return { ok: false, error: thumb.error! };
  const width = Math.round(Number(formData.get("width")));
  const height = Math.round(Number(formData.get("height")));
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    Math.max(width, height) > PHOTO_FULL_EDGE
  ) {
    return { ok: false, error: "invalid" };
  }

  const { supabase, userId } = await session();
  if (!userId) return { ok: false, error: "sessionExpired" };

  const { data: review } = await supabase
    .from("reviews")
    .select("id, photos:review_photos ( position )")
    .eq("user_id", userId)
    .eq("fragrance_id", fragranceId)
    .maybeSingle();
  if (!review) return { ok: false, error: "noReview" };
  if (review.photos.length >= MAX_PHOTOS) return { ok: false, error: "tooMany" };

  await pruneOrphans(supabase, userId);

  const id = crypto.randomUUID();
  const base = `${userId}/${review.id}/${id}`;
  const path = `${base}.${full.ext}`;
  const thumbPath = `${base}-t.${thumb.ext}`;
  const storage = supabase.storage.from(PHOTO_BUCKET);
  const options = { cacheControl: "31536000", upsert: false };
  const [a, b] = await Promise.all([
    storage.upload(path, full.file, { ...options, contentType: full.type }),
    storage.upload(thumbPath, thumb.file, { ...options, contentType: thumb.type }),
  ]);
  if (a.error || b.error) {
    console.error("[review-photos] upload", a.error?.message, b.error?.message);
    await storage.remove([path, thumbPath]);
    return { ok: false, error: "unknown" };
  }

  const position = Math.min(99, Math.max(-1, ...review.photos.map((p) => p.position)) + 1);
  const { data: photo, error } = await supabase
    .from("review_photos")
    .insert({
      id,
      review_id: review.id,
      user_id: userId,
      // The database copies it from the review anyway.
      fragrance_id: fragranceId,
      path,
      thumb_path: thumbPath,
      width,
      height,
      position,
    })
    .select("id, path, thumb_path, width, height, position")
    .single();
  if (error || !photo) {
    await storage.remove([path, thumbPath]);
    if (error && isRateLimited(error)) return { ok: false, error: "rateLimited" };
    if (error?.code === "23514") return { ok: false, error: "tooMany" };
    console.error("[review-photos] insert", error?.code, error?.message);
    return { ok: false, error: "unknown" };
  }

  await revalidateFragrance(fragranceId);
  return { ok: true, photo };
}

/** Deletes one photo (row + both files). Authors only; admins for moderation. */
export async function deleteReviewPhoto(photoId: string): Promise<{ ok: boolean }> {
  if (!uuid.safeParse(photoId).success) return { ok: false };
  const { supabase, userId } = await session();
  if (!userId) return { ok: false };
  const { data: photo, error } = await supabase
    .from("review_photos")
    .delete()
    .eq("id", photoId)
    .select("path, thumb_path")
    .maybeSingle();
  if (error || !photo) return { ok: false };
  await supabase.storage.from(PHOTO_BUCKET).remove([photo.path, photo.thumb_path]);
  refreshAfterChange();
  return { ok: true };
}

/** Saves the order of the user's photos for one review (ids in display order). */
export async function setReviewPhotoOrder(photoIds: string[]): Promise<{ ok: boolean }> {
  const parsed = z.array(z.uuid()).max(MAX_PHOTOS).safeParse(photoIds);
  if (!parsed.success) return { ok: false };
  const { supabase, userId } = await session();
  if (!userId) return { ok: false };
  const results = await Promise.all(
    parsed.data.map((id, position) =>
      supabase.from("review_photos").update({ position }).eq("id", id).eq("user_id", userId),
    ),
  );
  if (results.some((result) => result.error)) return { ok: false };
  refreshAfterChange();
  return { ok: true };
}
