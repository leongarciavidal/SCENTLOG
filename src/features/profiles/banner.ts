/**
 * Profile banners: shared rules for the browser (resizing, preview) and the
 * server (validation, storage). Safe to import from client components.
 */
import { getSupabaseConfig } from "@/lib/env";

export const BANNER_BUCKET = "profile-banners";
/** Largest original photo accepted from the device. */
export const BANNER_MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
/**
 * Largest banner sent to the server after resizing (a 2400px WebP is usually
 * 0.3–1.5 MB). Must stay below serverActions.bodySizeLimit and Vercel's
 * 4.5 MB request limit.
 */
export const BANNER_MAX_STORED_BYTES = 3.5 * 1024 * 1024;
/** Banners are resized in the browser to fit within this box (never enlarged). */
export const BANNER_MAX_WIDTH = 2400;
export const BANNER_MAX_HEIGHT = 1600;
export const BANNER_MIME_TYPES = ["image/webp", "image/jpeg", "image/png"] as const;
export type BannerMime = (typeof BANNER_MIME_TYPES)[number];

/** Public URL of a stored banner (the database keeps only the path). */
export function bannerUrl(path: string | null | undefined): string | null {
  const config = getSupabaseConfig();
  if (!path || !config) return null;
  return `${config.url.replace(/\/$/, "")}/storage/v1/object/public/${BANNER_BUCKET}/${path}`;
}

export function clampPosition(value: unknown): number {
  const number = Math.round(Number(value));
  return Number.isFinite(number) ? Math.min(100, Math.max(0, number)) : 50;
}

/**
 * Real file type from the first bytes, whatever the browser declared:
 * JPEG (FF D8 FF), PNG (89 50 4E 47 0D 0A 1A 0A) or WebP ("RIFF"…"WEBP").
 */
export function sniffImageType(bytes: Uint8Array): BannerMime | null {
  const starts = (signature: number[], offset = 0) =>
    signature.every((byte, index) => bytes[offset + index] === byte);
  if (starts([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  return null;
}
