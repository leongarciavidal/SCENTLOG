import { getFormatter, getTranslations } from "next-intl/server";

import { bucketValue } from "../scale";

/**
 * Half-star distribution as horizontal bars (5 at the top, 0.5 at the
 * bottom). Bars are scaled to the largest bucket; labels show percentages.
 */
export async function RatingHistogram({
  distribution,
  count,
  hrefFor,
}: {
  distribution: number[];
  count: number;
  /** Optional link per bucket (e.g. filter a profile's ratings). */
  hrefFor?: (value: number) => string;
}) {
  const [t, format] = await Promise.all([getTranslations("Ratings"), getFormatter()]);
  const max = Math.max(1, ...distribution);

  return (
    <figure className="flex flex-col gap-1">
      <figcaption className="sr-only">{t("distribution")}</figcaption>
      <ul className="flex flex-col-reverse gap-[3px]">
        {distribution.map((n, i) => {
          const value = bucketValue(i);
          const pct = count ? Math.round((n / count) * 100) : 0;
          const label = `${format.number(value, { minimumFractionDigits: 1 })} ★`;
          return (
            <li
              key={value}
              className="grid grid-cols-[2.25rem_minmax(0,1fr)_2.5rem] items-center gap-2 text-[0.6875rem] text-fg-faint tabular-nums"
            >
              {hrefFor && n > 0 ? (
                <a href={hrefFor(value)} className="text-right hover:text-fg">
                  {label}
                </a>
              ) : (
                <span className="text-right">{label}</span>
              )}
              <span className="h-1.5 overflow-hidden rounded-full bg-elevated">
                <span
                  className="grow-bar block h-full rounded-full bg-accent/80"
                  style={
                    {
                      width: `${(n / max) * 100}%`,
                      "--i": distribution.length - i,
                    } as React.CSSProperties
                  }
                />
              </span>
              <span>
                <span className="sr-only">{t("bucketLabel", { value, count: n })} · </span>
                {pct} %
              </span>
            </li>
          );
        })}
      </ul>
    </figure>
  );
}
