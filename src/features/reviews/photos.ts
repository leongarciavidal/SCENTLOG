/**
 * Review photos: shared rules for the browser (resizing, preview) and the
 * server (validation, storage). Safe to import from client components.
 */
import { getSupabaseConfig } from "@/lib/env";

export const PHOTO_BUCKET = "review-photos";
export const MAX_PHOTOS = 6;
/** Largest original accepted from the device (before resizing). */
export const PHOTO_MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
/** Largest stored files after resizing (bucket limit is 3 MB). */
export const PHOTO_MAX_FULL_BYTES = 2.5 * 1024 * 1024;
export const PHOTO_MAX_THUMB_BYTES = 400 * 1024;
/** Long side of each version, in pixels (never enlarged). */
export const PHOTO_FULL_EDGE = 1600;
export const PHOTO_THUMB_EDGE = 640;
export const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";

export type ReviewPhoto = {
  id: string;
  path: string;
  thumb_path: string;
  width: number;
  height: number;
  position: number;
};

/** Public URL of a stored photo (the database keeps only the path). */
export function photoUrl(path: string): string {
  const config = getSupabaseConfig();
  return `${(config?.url ?? "").replace(/\/$/, "")}/storage/v1/object/public/${PHOTO_BUCKET}/${path}`;
}

export const byPosition = <T extends { position: number }>(photos: T[] | null | undefined) =>
  [...(photos ?? [])].sort((a, b) => a.position - b.position);
