import Image from "next/image";

import { listTone } from "@/features/lists/tones";
import { cn } from "@/lib/utils";

function isLocalUrl(url: string) {
  return /^https?:\/\/(127\.0\.0\.1|localhost)(:|\/)/.test(url);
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
          "relative aspect-[4/5] overflow-hidden bg-surface outline outline-1 -outline-offset-1 outline-line",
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
          className="fade-in object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transition-none"
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={cn("relative aspect-[4/5] overflow-hidden text-ink", className)}
      style={{ backgroundColor: listTone(familySlug) }}
    >
      {/* Light falling across the paper */}
      <div className="absolute inset-0 bg-[linear-gradient(160deg,rgba(255,255,255,0.35),transparent_55%)]" />

      <div
        className={cn(
          "absolute flex flex-col justify-between border border-ink/70 transition-colors duration-300 group-hover:border-accent",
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
            "truncate font-semibold text-ink/70 uppercase [font-stretch:72%]",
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
            "font-serif leading-[1.02] text-balance text-ink italic",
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
            "items-end justify-between border-t border-ink/30 pt-1 text-ink/65 [font-stretch:72%]",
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
