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
 * A plain <img> is used on purpose: avatars are already resized to 512px
 * WebP before upload, so Next's image optimiser adds nothing here.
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

  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return (
      <img
        src={url}
        alt=""
        width={PIXELS[size]}
        height={PIXELS[size]}
        decoding="async"
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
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
