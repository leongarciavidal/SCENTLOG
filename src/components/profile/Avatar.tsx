import Image from "next/image";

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
 * Avatars are resized to 512px WebP before upload, so small avatars use a
 * plain lazy <img>; only the profile header photo (priority) goes through
 * Next's optimiser.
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

  if (url && priority) {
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
        preload
        fetchPriority="high"
        // Local Supabase (127.0.0.1) is blocked by the optimiser; dev only.
        unoptimized={/^https?:\/\/(127\.0\.0\.1|localhost)(:|\/)/.test(url)}
        className={cn(base, "object-cover")}
      />
    );
  }

  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return (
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
    <span aria-hidden="true" className={cn(base, "font-serif text-fg-muted uppercase")}>
      {name.charAt(0)}
    </span>
  );
}
