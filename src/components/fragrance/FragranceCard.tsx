import { useFormatter, useTranslations } from "next-intl";

import { RatingStars } from "@/components/ui/RatingStars";
import { Link } from "@/i18n/navigation";
import type { FragranceCardData } from "@/features/fragrances/queries";
import { displayRating } from "@/features/ratings/display";
import { cn } from "@/lib/utils";

import { FragranceArtwork } from "./FragranceArtwork";

/** Catalogue card linking to the fragrance page. */
export function FragranceCard({
  fragrance,
  size = "default",
  priority,
  className,
  meta,
  showReviews = false,
  morph = false,
}: {
  fragrance: FragranceCardData;
  size?: "default" | "large";
  priority?: boolean;
  className?: string;
  /** Replaces the community rating line (e.g. a user's own rating and status). */
  meta?: React.ReactNode;
  /** Adds the number of reviews to the rating line. */
  showReviews?: boolean;
  /**
   * Morph the artwork into the fragrance page's hero on navigation. Only
   * where each fragrance appears once on the page (shared names must be
   * unique).
   */
  morph?: boolean;
}) {
  const t = useTranslations("Fragrance");
  const format = useFormatter();
  const shown = displayRating(fragrance);
  const td = useTranslations("Demo");
  const ratingLabel = (value: number) =>
    t("ratingLabel", {
      rating: format.number(value, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    });

  return (
    <article className={cn("group relative flex flex-col", className)}>
      <FragranceArtwork
        name={fragrance.name}
        brand={fragrance.brand.name}
        concentrationShort={fragrance.concentration.toUpperCase()}
        year={fragrance.release_year}
        imageUrl={fragrance.image_url}
        familySlug={fragrance.family?.slug}
        size={size}
        priority={priority}
        morph={morph ? `fragrance-${fragrance.slug}` : undefined}
        tilt={size === "large" ? 1.5 : undefined}
      />

      {/* No transform on this block: it would trap the link's full-card overlay
          (after:inset-0) inside it and make only the text clickable. */}
      <div className="mt-3 flex flex-col gap-0.5">
        <p className="eyebrow truncate">{fragrance.brand.name}</p>
        <h3
          className={cn(
            "leading-snug font-semibold text-fg",
            size === "large" ? "text-h2" : "text-[0.9375rem]",
          )}
        >
          <Link
            href={`/fragrances/${fragrance.slug}`}
            className="group-hover:text-accent after:absolute after:inset-0 after:z-10"
          >
            {fragrance.name}
          </Link>
        </h3>
        <p className="text-xs text-fg-muted">
          {t(`concentration.${fragrance.concentration}`)}
          {fragrance.release_year ? ` · ${fragrance.release_year}` : null}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-fg-faint">
          {meta ? (
            meta
          ) : shown === null ? (
            <span>{t("notRated")}</span>
          ) : (
            <>
              <RatingStars rating={shown.average} label={ratingLabel(shown.average)} />
              <span className="tabular-nums">{t("ratingCount", { count: shown.count })}</span>
              {shown.demoCount > 0 ? (
                <span className="text-[0.625rem] tracking-[0.08em] lowercase">{td("badge")}</span>
              ) : null}
            </>
          )}
          {showReviews && fragrance.review_count > 0 ? (
            <span className="tabular-nums">
              {t("reviewCount", { count: fragrance.review_count })}
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}
