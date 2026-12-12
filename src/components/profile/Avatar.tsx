import Image from "next/image";

import { canOptimize } from "@/lib/images";
import { cn } from "@/lib/utils";

/** Intrinsic size hints (largest rendered size) so the browser reserves space. */
const PIXELS = { sm: 28, md: 48, lg: 112 } as const;

const SIZES = {
  sm: "size-7 text-xs",
  md: "size-12 text-base",
  lg: "size-16 text-h2 sm:size-28 sm:text-h1",
};

/**
 * Round profile picture. Falls back to the first letter of the name.
 * Avatars are uploaded as 512px WebP and served through Next's optimiser at
 * the size they are shown (a 28px avatar no longer downloads 512px). Only
 * the profile header photo (priority) is fetched eagerly.
 */
export function Avatar({
  url,
  name,
  size = "md",
  className,
  priority = false,
}: {
  url: string | null | undefined;
  name: string;
  size?: keyof typeof SIZES;
  className?: string;
  /** The main image of the page (profile header): fetched first, never lazy. */
  priority?: boolean;
}) {
  const base = cn(
    "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-elevated ring-1 ring-line-strong",
    SIZES[size],
    className,
  );

  if (url && (priority || canOptimize(url))) {
    // The profile header photo is the page's main image: served through Next's
    // optimiser so it comes from our own origin (no extra connection to
    // Storage), cached at the edge and resized to the displayed size.
    return (
      <Image
        src={url}
        alt=""
        width={PIXELS[size]}
        height={PIXELS[size]}
        sizes={size === "lg" ? "(min-width: 640px) 112px, 64px" : `${PIXELS[size]}px`}
        preload={priority}
        fetchPriority={priority ? "high" : undefined}
        // Local Supabase in development and other hosts are served as-is.
        unoptimized={!canOptimize(url)}
        className={cn(base, "object-cover")}
      />
    );
  }

  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt=""
        width={PIXELS[size]}
        height={PIXELS[size]}
        decoding="async"
        loading="lazy"
        className={cn(base, "object-cover")}
      />
    );
  }
  return (
    <span aria-hidden="true" className={cn(base, "text-fg-muted uppercase")}>
      {name.charAt(0)}
    </span>
  );
}
