import { getFormatter, getTranslations } from "next-intl/server";

import { RatingStars } from "@/components/ui/RatingStars";

import { RatingHistogram } from "./RatingHistogram";

/** Community mean with up to two decimals (4,7 · 4,25 · 3,85). */
export function ratingFormatter(format: Awaited<ReturnType<typeof getFormatter>>) {
  return (n: number) => format.number(n, { minimumFractionDigits: 1, maximumFractionDigits: 2 });
}

/**
 * Community rating block: real mean (never invented), stars, number of
 * ratings and the half-star distribution as horizontal bars.
 */
export async function CommunityRating({
  average,
  count,
  distribution,
  demoNote = false,
}: {
  average: number | null;
  count: number;
  distribution: number[];
  /** Some ratings come from demo accounts: say so under the count. */
  demoNote?: boolean;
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
          <p className="font-serif text-h3 text-fg-muted italic">{t("notRatedYet")}</p>
        ) : (
          <>
            <p className="flex items-baseline gap-1.5">
              <span className="numeral text-[4.5rem] leading-[0.85] text-fg">{fmt(average)}</span>
              <span className="font-serif text-h3 text-fg-faint italic">/ 5</span>
            </p>
            <RatingStars rating={average} label={t("averageLabel", { rating: fmt(average) })} />
            <p className="folio">{t("count", { count })}</p>
            {demoNote ? <p className="folio">{td("ratingsNote")}</p> : null}
          </>
        )}
      </div>

      {count > 0 ? <RatingHistogram distribution={distribution} count={count} /> : null}
    </div>
  );
}
