import { getFormatter, getTranslations } from "next-intl/server";

import { cn } from "@/lib/utils";

import { REVIEW_DIMENSIONS } from "../constants";
import type { ReviewInsights as Insights } from "../queries";

/** Below these sample sizes a figure is not shown: it would mislead. */
const MIN_DIMENSION = 3;
const MIN_WEAR = 3;
const MIN_SPREAD = 5;
const MIN_MONTH = 3;

const WEAR = ["spring", "summer", "autumn", "winter", "day", "night"] as const;

/**
 * What authentic reviews say beyond the stars: performance, when to wear it,
 * how much people agree and how the rating has moved. Each part appears only
 * with enough data, and always says how many people it is based on.
 */
export async function ReviewInsights({
  insights,
  ratingCount,
}: {
  insights: Insights;
  /** Community ratings shown above (for the "few ratings" caution). */
  ratingCount: number;
}) {
  const [t, tr, format] = await Promise.all([
    getTranslations("ReviewInsights"),
    getTranslations("Reviews"),
    getFormatter(),
  ]);
  const one = (n: number) =>
    format.number(n, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  const dims = REVIEW_DIMENSIONS.filter((key) => insights.dimensions[key].n >= MIN_DIMENSION);
  const wearVoters = insights.wear.voters;
  const months = insights.trend.filter((m) => m.n >= MIN_MONTH);
  const spread = insights.spread;
  const agreement =
    spread.n < MIN_SPREAD ? null : spread.sd <= 0.6 ? "high" : spread.sd <= 1.1 ? "mixed" : "split";

  const nothing =
    dims.length === 0 && wearVoters < MIN_WEAR && agreement === null && months.length < 2;
  if (nothing) {
    return ratingCount > 0 && ratingCount < MIN_SPREAD ? (
      <p className="max-w-2xl text-sm text-fg-faint">{t("fewRatings", { count: ratingCount })}</p>
    ) : null;
  }

  return (
    <div className="grid gap-x-12 gap-y-10 border-b border-line pb-10 md:grid-cols-2">
      {dims.length > 0 ? (
        <section className="flex flex-col gap-4">
          <h3 className="eyebrow">{t("performance")}</h3>
          <dl className="flex flex-col gap-3">
            {dims.map((key, i) => {
              const d = insights.dimensions[key];
              return (
                <div key={key} className="grid grid-cols-[7.5rem_1fr_auto] items-center gap-3">
                  <dt className="text-sm text-fg-muted">{tr(`dimensions.${key}`)}</dt>
                  <dd
                    className="h-1.5 overflow-hidden rounded-full bg-line-strong/60"
                    aria-hidden="true"
                  >
                    <span
                      className="grow-bar block h-full rounded-full bg-accent"
                      style={{ width: `${((d.avg ?? 0) / 5) * 100}%`, ["--i" as string]: i }}
                    />
                  </dd>
                  <dd className="folio text-right">
                    <span className="text-fg">{one(d.avg ?? 0)}</span> / 5 ·{" "}
                    {t("people", { count: d.n })}
                  </dd>
                </div>
              );
            })}
          </dl>
        </section>
      ) : null}

      {wearVoters >= MIN_WEAR ? (
        <section className="flex flex-col gap-4">
          <h3 className="eyebrow">
            {t("wear")}{" "}
            <span className="font-normal normal-case">· {t("people", { count: wearVoters })}</span>
          </h3>
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {WEAR.map((key) => {
              const share = insights.wear[key] / wearVoters;
              return (
                <li
                  key={key}
                  className={cn(
                    "flex flex-col items-center gap-1.5 rounded-md border px-2 py-3 text-center",
                    share >= 0.5 ? "border-accent text-fg" : "border-line text-fg-faint",
                  )}
                >
                  <span className="text-xs">
                    {tr(key === "day" || key === "night" ? `times.${key}` : `seasons.${key}`)}
                  </span>
                  <span className="numeral text-sm">
                    {format.number(share, { style: "percent" })}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {agreement ? (
        <section className="flex flex-col gap-2">
          <h3 className="eyebrow">{t("agreement")}</h3>
          <p className="text-h3 text-fg">{t(`agreementLevel.${agreement}`)}</p>
          <p className="text-sm text-fg-muted">
            {t("agreementDetail", { sd: one(spread.sd), count: spread.n })}
          </p>
        </section>
      ) : ratingCount > 0 && ratingCount < MIN_SPREAD ? (
        <p className="text-sm text-fg-faint">{t("fewRatings", { count: ratingCount })}</p>
      ) : null}

      {months.length >= 2 ? (
        <section className="flex flex-col gap-4">
          <h3 className="eyebrow">{t("trend")}</h3>
          <ol className="flex h-24 items-end gap-2" aria-label={t("trend")}>
            {months.slice(-12).map((m, i) => (
              <li key={m.month} className="flex flex-1 flex-col items-center gap-1.5">
                <span className="folio">{one(m.avg)}</span>
                <span
                  className="w-full rounded-t-sm bg-accent/70"
                  style={{ height: `${(m.avg / 5) * 56}px`, ["--i" as string]: i }}
                  aria-hidden="true"
                />
                <span className="folio">
                  {format.dateTime(new Date(`${m.month}-01T12:00:00Z`), { month: "short" })}
                </span>
                <span className="sr-only">{t("people", { count: m.n })}</span>
              </li>
            ))}
          </ol>
          <p className="text-xs text-fg-faint">{t("trendHint", { min: MIN_MONTH })}</p>
        </section>
      ) : null}
    </div>
  );
}
