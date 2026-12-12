import { getFormatter, getTranslations } from "next-intl/server";

import { DemoBadge } from "@/components/demo/DemoBadge";
import { RatingStars } from "@/components/ui/RatingStars";

import { RatingHistogram } from "./RatingHistogram";

/** Community mean with up to two decimals (4,7 · 4,25 · 3,85). */
export function ratingFormatter(format: Awaited<ReturnType<typeof getFormatter>>) {
  return (n: number) => format.number(n, { minimumFractionDigits: 1, maximumFractionDigits: 2 });
}

/**
 * Rating block: mean, stars, number of ratings and the half-star distribution
 * as horizontal bars. Callers pass the displayed figures (real and demo
 * ratings together, see features/ratings/display); when some come from demo
 * accounts a small "demo" mark sits next to the count.
 */
export async function CommunityRating({
  average,
  count,
  distribution,
  demoCount = 0,
}: {
  average: number | null;
  count: number;
  distribution: number[];
  /** How many of `count` come from demo accounts. */
  demoCount?: number;
}) {
  const [t, format] = await Promise.all([getTranslations("Ratings"), getFormatter()]);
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
            <p className="folio flex items-center gap-2">
              <span>{t("count", { count })}</span>
              {demoCount > 0 ? <DemoBadge /> : null}
            </p>
          </>
        )}
      </div>

      {count > 0 ? <RatingHistogram distribution={distribution} count={count} /> : null}
    </div>
  );
}
