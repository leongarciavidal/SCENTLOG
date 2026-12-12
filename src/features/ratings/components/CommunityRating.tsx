import { getFormatter, getTranslations } from "next-intl/server";

import { DemoBadge } from "@/components/demo/DemoBadge";
import { RatingStars } from "@/components/ui/RatingStars";

import { RatingHistogram } from "./RatingHistogram";

/** Community mean with up to two decimals (4,7 · 4,25 · 3,85). */
export function ratingFormatter(format: Awaited<ReturnType<typeof getFormatter>>) {
  return (n: number) => format.number(n, { minimumFractionDigits: 1, maximumFractionDigits: 2 });
}

/**
 * Community rating block: real mean of real accounts (never invented), stars,
 * number of ratings and the half-star distribution as horizontal bars.
 * Ratings from demo accounts never enter that mean; when there are some they
 * get their own line, labelled as demo.
 */
export async function CommunityRating({
  average,
  count,
  distribution,
  demo = null,
}: {
  average: number | null;
  count: number;
  distribution: number[];
  /** Mean and number of ratings from demo accounts (kept apart). */
  demo?: { average: number; count: number } | null;
}) {
  const [t, td, format] = await Promise.all([
    getTranslations("Ratings"),
    getTranslations("Demo"),
    getFormatter(),
  ]);
  const fmt = ratingFormatter(format);

  return (
    <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] sm:gap-8">
      <div className="flex flex-col gap-2">
        <h2 id="community-rating-title" className="eyebrow">
          {t("communityRating")}
        </h2>
        {average === null || count === 0 ? (
          <p className="text-h3 text-fg-muted">{t("notRatedYet")}</p>
        ) : (
          <>
            <p className="flex items-baseline gap-1.5">
              <span className="numeral text-[3rem] leading-none text-fg">{fmt(average)}</span>
              <span className="text-sm text-fg-faint">/ 5</span>
            </p>
            <RatingStars rating={average} label={t("averageLabel", { rating: fmt(average) })} />
            <p className="folio">{t("count", { count })}</p>
          </>
        )}
        {demo && demo.count > 0 ? (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-muted">
            <DemoBadge />
            <span>{td("score", { rating: fmt(demo.average), count: demo.count })}</span>
          </p>
        ) : null}
      </div>

      {count > 0 ? <RatingHistogram distribution={distribution} count={count} /> : null}
    </div>
  );
}
