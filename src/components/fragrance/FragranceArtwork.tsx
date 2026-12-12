import Image from "next/image";
import { ViewTransition } from "react";

import { familyTint } from "@/features/lists/tones";
import { canOptimize } from "@/lib/images";
import { cn } from "@/lib/utils";

/**
 * Rendered widths: grids are 2 columns on phones, 3 from sm, 4–5 from lg;
 * "compact" posters sit 4 to a row on phones; "thumb" is a small list image.
 */
const SIZES = {
  large: "(min-width: 1024px) 34vw, (min-width: 640px) 50vw, 100vw",
  default: "(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw",
  compact: "(min-width: 1024px) 20vw, (min-width: 640px) 33vw, 25vw",
  thumb: "96px",
} as const;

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
  /**
   * Shared-element name: the same artwork on two pages (card → fragrance
   * page) morphs between them during navigation. Must be unique on a page.
   */
  morph?: string;
  /** Tilt strength override (1 = normal); the homepage hero uses more. */
  tilt?: number;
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
  morph,
  tilt: tiltStrength,
}: Props) {
  // Small list thumbnails stay still; every other size reacts to the cursor.
  const tilt = size === "thumb" ? undefined : String(tiltStrength ?? (size === "large" ? 0.6 : 1));
  const visual = imageUrl ? (
    <div
      data-tilt={tilt}
      className={cn(
        "relative aspect-[4/5] overflow-hidden rounded-md bg-surface ring-1 ring-line ring-inset",
        tilt && "specimen",
        className,
      )}
    >
      <Image
        src={imageUrl}
        alt={`${brand} ${name}`}
        fill
        preload={priority}
        // Only hosted Supabase Storage goes through the optimiser (local
        // Supabase in development and other hosts are served as-is).
        unoptimized={!canOptimize(imageUrl)}
        sizes={SIZES[size]}
        className="fade-in object-cover transition-transform duration-700 ease-[var(--ease-glide)] group-hover:scale-[1.04] motion-reduce:transition-none"
      />
    </div>
  ) : (
    <div
      aria-hidden="true"
      data-tilt={tilt}
      className={cn(
        "relative aspect-[4/5] overflow-hidden rounded-md text-fg ring-1 ring-line transition-shadow duration-200 ring-inset group-hover:ring-line-strong",
        tilt && "specimen",
        className,
      )}
      style={{ background: familyTint(familySlug) }}
    >
      <div
        className={cn(
          "absolute flex flex-col justify-between",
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
            "truncate font-semibold text-fg-muted uppercase",
            size === "thumb" && "hidden",
            size === "compact"
              ? "text-[0.5rem] tracking-[0.06em] sm:text-[0.625rem] sm:tracking-[0.08em]"
              : "text-[0.625rem] tracking-[0.08em]",
          )}
        >
          {brand}
          <span aria-hidden="true" className="specimen-rule mt-1.5 block h-px w-8 bg-accent" />
        </span>

        <span
          className={cn(
            "specimen-name leading-[1.1] font-semibold tracking-[-0.02em] text-balance text-fg",
            size === "large"
              ? "text-[1.75rem] sm:text-[2.25rem]"
              : size === "compact"
                ? "line-clamp-3 text-[min(0.75rem,3.1vw)] break-words sm:text-lg"
                : size === "thumb"
                  ? "line-clamp-3 text-[0.625rem] break-words"
                  : "text-base sm:text-lg",
          )}
        >
          {name}
        </span>

        <span
          className={cn(
            "items-end justify-between text-fg-muted",
            size === "compact" ? "hidden sm:flex" : size === "thumb" ? "hidden" : "flex",
          )}
        >
          <span className="text-[0.625rem] font-semibold tracking-[0.08em] uppercase">
            {concentrationShort}
          </span>
          {year ? (
            <span className="text-[0.625rem] tracking-[0.08em] tabular-nums">{year}</span>
          ) : null}
        </span>
      </div>
    </div>
  );

  return morph ? (
    <ViewTransition name={morph} share="morph" default="none">
      {visual}
    </ViewTransition>
  ) : (
    visual
  );
}
