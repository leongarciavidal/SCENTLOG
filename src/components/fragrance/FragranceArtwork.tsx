import Image from "next/image";

import { cn } from "@/lib/utils";

/** Muted background tones per olfactive family, used when there is no photo. */
// Slate base (#1d242c) with a faint tint per family, in tune with the palette.
const FAMILY_TONES: Array<[prefix: string, tone: string]> = [
  ["amber", "#2a2520"],
  ["gourmand", "#2b241e"],
  ["leather", "#28231f"],
  ["floral", "#28222a"],
  ["chypre", "#232823"],
  ["citrus", "#29281f"],
  ["green", "#1f2a25"],
  ["aromatic", "#1f2829"],
  ["woody", "#25252a"],
];

function isLocalUrl(url: string) {
  return /^https?:\/\/(127\.0\.0\.1|localhost)(:|\/)/.test(url);
}

function toneFor(familySlug: string | null | undefined) {
  if (!familySlug) return "#1d242c";
  return FAMILY_TONES.find(([prefix]) => familySlug.startsWith(prefix))?.[1] ?? "#1d242c";
}

type Props = {
  name: string;
  brand: string;
  concentrationShort: string;
  year: number | null;
  imageUrl: string | null;
  familySlug?: string | null;
  /**
   * "compact": poster-sized on phones (4 in a row), normal from sm up.
   * "thumb": small at every width (list rows): only the name.
   */
  size?: "default" | "large" | "compact" | "thumb";
  priority?: boolean;
  className?: string;
};

/**
 * Fragrance visual. Shows the photo when one exists; otherwise renders an
 * editorial "label" composed from the fragrance's own data — never a stock
 * or third-party image.
 */
export function FragranceArtwork({
  name,
  brand,
  concentrationShort,
  year,
  imageUrl,
  familySlug,
  size = "default",
  priority,
  className,
}: Props) {
  if (imageUrl) {
    return (
      <div
        className={cn(
          "relative aspect-[4/5] overflow-hidden rounded-md bg-surface ring-1 ring-line transition-shadow duration-150 ring-inset group-hover:ring-2 group-hover:ring-accent",
          className,
        )}
      >
        <Image
          src={imageUrl}
          alt={`${brand} ${name}`}
          fill
          preload={priority}
          // Local Supabase (127.0.0.1) is blocked by Next's optimiser for
          // security; those dev-only images are served as-is.
          unoptimized={isLocalUrl(imageUrl)}
          sizes={
            size === "large" ? "(min-width: 1024px) 50vw, 100vw" : "(min-width: 1024px) 25vw, 50vw"
          }
          className="object-cover"
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative aspect-[4/5] overflow-hidden rounded-md ring-1 ring-line transition-shadow duration-150 ring-inset group-hover:ring-2 group-hover:ring-accent",
        className,
      )}
      style={{ backgroundColor: toneFor(familySlug) }}
    >
      {/* Soft vignette for depth */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_30%,rgba(255,255,255,0.05),transparent_65%)]" />

      <div
        className={cn(
          "absolute flex flex-col justify-between rounded-sm border border-fg/10",
          size === "large"
            ? "inset-5 p-5 sm:inset-6 sm:p-6"
            : size === "compact"
              ? "inset-1 p-1.5 sm:inset-3 sm:p-3"
              : size === "thumb"
                ? "inset-1 justify-center p-1"
                : "inset-2.5 p-2.5 sm:inset-3 sm:p-3",
        )}
      >
        <span
          className={cn(
            "truncate font-semibold text-fg/60 uppercase",
            size === "thumb" && "hidden",
            size === "compact"
              ? "text-[0.5rem] tracking-[0.06em] sm:text-[0.625rem] sm:tracking-[0.12em]"
              : "text-[0.625rem] tracking-[0.12em]",
          )}
        >
          {brand}
        </span>

        <span
          className={cn(
            "font-serif leading-[1.05] text-balance text-fg/90",
            size === "large"
              ? "text-[2rem] sm:text-[2.5rem]"
              : size === "compact"
                ? "line-clamp-3 text-[min(0.75rem,3.1vw)] break-words sm:text-xl"
                : size === "thumb"
                  ? "line-clamp-3 text-[0.625rem] break-words"
                  : "text-lg sm:text-xl",
          )}
        >
          {name}
        </span>

        <span
          className={cn(
            "items-end justify-between text-fg/50",
            size === "compact" ? "hidden sm:flex" : size === "thumb" ? "hidden" : "flex",
          )}
        >
          <span className="text-[0.625rem] font-semibold tracking-[0.12em] uppercase">
            {concentrationShort}
          </span>
          {year ? (
            <span className="text-[0.625rem] tracking-[0.08em] tabular-nums">{year}</span>
          ) : null}
        </span>
      </div>
    </div>
  );
}
