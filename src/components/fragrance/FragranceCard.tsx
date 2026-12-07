import { useFormatter, useTranslations } from "next-intl";

import { RatingStars } from "@/components/ui/RatingStars";
import { Link } from "@/i18n/navigation";
import type { FragranceCardData } from "@/features/fragrances/queries";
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
}: {
  fragrance: FragranceCardData;
  size?: "default" | "large";
  priority?: boolean;
  className?: string;
  /** Replaces the community rating line (e.g. a user's own rating and status). */
  meta?: React.ReactNode;
  /** Adds the number of reviews to the rating line. */
  showReviews?: boolean;
}) {
  const t = useTranslations("Fragrance");
  const format = useFormatter();
  const rating = fragrance.rating_avg === null ? null : Number(fragrance.rating_avg);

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
      />

      <div className="mt-3 flex flex-col gap-1 border-t border-rule pt-2">
        <p className="eyebrow truncate">{fragrance.brand.name}</p>
        <h3
          className={cn(
            "font-serif leading-[1.15] text-fg",
            size === "large" ? "text-h2" : "text-[1.0625rem]",
          )}
        >
          <Link
            href={`/fragrances/${fragrance.slug}`}
            className="decoration-accent decoration-1 underline-offset-4 group-hover:text-accent group-hover:underline after:absolute after:inset-0"
          >
            {fragrance.name}
          </Link>
        </h3>
        <p className="folio text-fg-muted">
          {t(`concentration.${fragrance.concentration}`)}
          {fragrance.release_year ? ` · ${fragrance.release_year}` : null}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-fg-faint">
          {meta ? (
            meta
          ) : rating === null ? (
            <span>{t("notRated")}</span>
          ) : (
            <>
              <RatingStars
                rating={rating}
                label={t("ratingLabel", {
                  rating: format.number(rating, {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  }),
                })}
              />
              <span className="tabular-nums">
                {t("ratingCount", { count: fragrance.rating_count })}
              </span>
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
