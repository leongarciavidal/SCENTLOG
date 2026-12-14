import { getFormatter, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { FragranceArtwork } from "@/components/fragrance/FragranceArtwork";
import type { FragranceCardData } from "@/features/fragrances/queries";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import type { Feeling, Occasion, Weather } from "../constants";
import type { WearStats } from "../queries";

/** Meteorological seasons by month, for each hemisphere. */
const SEASON_OF_MONTH = {
  north: [
    "winter",
    "winter",
    "spring",
    "spring",
    "spring",
    "summer",
    "summer",
    "summer",
    "autumn",
    "autumn",
    "autumn",
    "winter",
  ],
  south: [
    "summer",
    "summer",
    "autumn",
    "autumn",
    "autumn",
    "winter",
    "winter",
    "winter",
    "spring",
    "spring",
    "spring",
    "summer",
  ],
} as const;
const SEASONS = ["spring", "summer", "autumn", "winter"] as const;

/** Below this many logs the season split says more about chance than taste. */
const MIN_LOGS_FOR_SEASONS = 8;

/**
 * Journal statistics: only counts of what was logged. No score, no streak
 * pressure; days without a log are shown as a plain number.
 */
export async function JournalStats({
  stats,
  cards,
  isOwn,
  hemisphere,
  hemisphereHref,
  username,
}: {
  stats: WearStats;
  cards: Map<string, FragranceCardData>;
  isOwn: boolean;
  hemisphere: "north" | "south";
  hemisphereHref: (h: "north" | "south") => string;
  username: string;
}) {
  const [t, tl, format] = await Promise.all([
    getTranslations("WearJournal.stats"),
    getTranslations("Logs"),
    getFormatter(),
  ]);
  const day = (iso: string) =>
    format.dateTime(new Date(`${iso}T00:00:00Z`), {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });

  const maxMonthly = Math.max(1, ...stats.monthly.map((m) => m.uses));
  const maxWeekly = Math.max(1, ...stats.weekly.map((w) => w.uses));
  // Averages only count from the first period with a log: a new diary is not
  // diluted by the empty months before it started.
  const average = (rows: { uses: number }[]) => {
    const start = rows.findIndex((r) => r.uses > 0);
    if (start < 0) return 0;
    const span = rows.slice(start);
    return span.reduce((sum, r) => sum + r.uses, 0) / span.length;
  };
  const weeksWithData = stats.weekly.some((w) => w.uses > 0);
  const perWeek = average(stats.weekly);
  const perMonth = average(stats.monthly);

  const seasons = SEASONS.map((season) => ({
    season,
    uses: stats.month_of_year
      .filter((row) => SEASON_OF_MONTH[hemisphere][row.m - 1] === season)
      .reduce((sum, row) => sum + row.uses, 0),
  }));
  const seasonTotal = seasons.reduce((sum, s) => sum + s.uses, 0);
  const rotation = stats.owned ? Math.round((stats.owned_worn_90 / stats.owned) * 100) : null;
  const top = stats.top.filter((row) => cards.has(row.id));
  const neglected = stats.neglected.filter((row) => cards.has(row.id));

  return (
    <div className="flex flex-col gap-12">
      {/* Key figures */}
      <dl className="grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-4">
        <Figure
          label={t("totalLabel")}
          value={stats.total}
          hint={t("fragrancesHint", { count: stats.fragrances })}
        />
        <Figure
          label={t("last30Label")}
          value={stats.uses_30}
          hint={t("daysHint", { days: stats.days_30, empty: 30 - stats.days_30 })}
        />
        <Figure
          label={t("perWeekLabel")}
          value={format.number(perWeek, { maximumFractionDigits: 1 })}
          hint={t("perMonthHint", { value: format.number(perMonth, { maximumFractionDigits: 1 }) })}
        />
        <Figure
          label={t("rotationLabel")}
          value={rotation === null ? "—" : `${rotation}%`}
          hint={
            rotation === null
              ? t("rotationEmpty")
              : t(isOwn ? "rotationHintOwn" : "rotationHint", {
                  worn: stats.owned_worn_90,
                  owned: stats.owned,
                })
          }
        />
      </dl>

      {/* Most worn */}
      {top.length ? (
        <Block title={t("topTitle")}>
          <ol className="flex flex-col divide-y divide-line">
            {top.map((row, i) => {
              const f = cards.get(row.id)!;
              return (
                <li key={row.id} className="flex items-center gap-3 py-3">
                  <span className="w-5 text-right font-mono text-xs text-fg-faint tabular-nums">
                    {i + 1}
                  </span>
                  <FragranceThumb f={f} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="eyebrow truncate">{f.brand.name}</span>
                    <Link
                      href={`/${username}/diary?fragrance=${f.slug}`}
                      className="truncate text-sm font-semibold hover:text-accent"
                    >
                      {f.name}
                    </Link>
                    <span className="text-xs text-fg-faint">
                      {t("lastWorn", { date: day(row.last) })}
                    </span>
                  </span>
                  <span className="flex w-24 flex-col items-end gap-1 sm:w-40">
                    <span className="text-sm font-semibold tabular-nums">
                      {t("uses", { count: row.uses })}
                    </span>
                    <Bar value={row.uses / top[0].uses} strong={i === 0} />
                  </span>
                </li>
              );
            })}
          </ol>
        </Block>
      ) : null}

      {/* Monthly and weekly frequency */}
      <div className="grid gap-12 lg:grid-cols-2">
        <Block title={t("monthlyTitle")}>
          <Columns
            items={stats.monthly.map((m) => ({
              key: m.month,
              value: m.uses,
              label: format.dateTime(new Date(`${m.month}-01T00:00:00Z`), {
                month: "narrow",
                timeZone: "UTC",
              }),
              title: `${format.dateTime(new Date(`${m.month}-01T00:00:00Z`), { month: "long", year: "numeric", timeZone: "UTC" })}: ${t("uses", { count: m.uses })} · ${t("days", { count: m.days })}`,
            }))}
            max={maxMonthly}
          />
        </Block>
        <Block title={t("weeklyTitle")}>
          {weeksWithData ? (
            <Columns
              items={stats.weekly.map((w) => ({
                key: w.week,
                value: w.uses,
                label: "",
                title: `${t("weekOf", { date: day(w.week) })}: ${t("uses", { count: w.uses })}`,
              }))}
              max={maxWeekly}
            />
          ) : (
            <p className="text-sm text-fg-faint">{t("noRecent")}</p>
          )}
        </Block>
      </div>

      {/* Seasons, contexts, weather, feelings */}
      <div className="grid gap-12 lg:grid-cols-2">
        <Block
          title={t("seasonsTitle")}
          aside={
            <span className="flex gap-1 text-xs">
              {(["north", "south"] as const).map((h) => (
                <Link
                  key={h}
                  href={hemisphereHref(h)}
                  scroll={false}
                  aria-current={h === hemisphere ? "true" : undefined}
                  className={cn(
                    "rounded-full px-2.5 py-1",
                    h === hemisphere ? "bg-elevated text-fg" : "text-fg-muted hover:text-fg",
                  )}
                >
                  {t(`hemispheres.${h}`)}
                </Link>
              ))}
            </span>
          }
        >
          {seasonTotal >= MIN_LOGS_FOR_SEASONS ? (
            <>
              <Bars
                rows={seasons.map((s) => ({
                  key: s.season,
                  label: t(`seasons.${s.season}`),
                  value: s.uses,
                }))}
                total={seasonTotal}
              />
              <p className="mt-3 text-xs text-fg-faint">{t("seasonsNote")}</p>
            </>
          ) : (
            <p className="text-sm text-fg-faint">
              {t("seasonsNotEnough", { min: MIN_LOGS_FOR_SEASONS })}
            </p>
          )}
        </Block>

        <Block title={t("contextsTitle")}>
          {stats.contexts.length ? (
            <Bars
              rows={stats.contexts.map((c) => ({
                key: c.key,
                label: tl(`occasions.${c.key as Occasion}`),
                value: c.uses,
              }))}
              total={stats.total}
            />
          ) : (
            <p className="text-sm text-fg-faint">{t("contextsEmpty")}</p>
          )}
        </Block>

        <Block title={t("weatherTitle")}>
          {stats.weather.length || stats.temperature ? (
            <div className="flex flex-col gap-4">
              {stats.weather.length ? (
                <Bars
                  rows={stats.weather.map((w) => ({
                    key: w.key,
                    label: tl(`weathers.${w.key as Weather}`),
                    value: w.uses,
                  }))}
                  total={stats.total}
                />
              ) : null}
              {stats.temperature ? (
                <p className="text-sm text-fg-muted">
                  {t("temperature", {
                    min: stats.temperature.min,
                    max: stats.temperature.max,
                    avg: format.number(stats.temperature.avg, { maximumFractionDigits: 1 }),
                    count: stats.temperature.logs,
                  })}
                </p>
              ) : null}
            </div>
          ) : (
            <p className="text-sm text-fg-faint">{t("weatherEmpty")}</p>
          )}
        </Block>

        <Block title={t("feelingsTitle")}>
          {stats.feelings.length ? (
            <Bars
              rows={stats.feelings.map((f) => ({
                key: f.key,
                label: tl(`feelingNames.${f.key as Feeling}`),
                value: f.uses,
              }))}
              total={stats.total}
            />
          ) : (
            <p className="text-sm text-fg-faint">{t("feelingsEmpty")}</p>
          )}
        </Block>
      </div>

      {/* Neglected bottles: personal, only for the owner */}
      {isOwn && neglected.length ? (
        <Block title={t("neglectedTitle")}>
          <p className="-mt-2 mb-4 text-xs text-fg-faint">{t("neglectedHint")}</p>
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {neglected.map((row) => {
              const f = cards.get(row.id)!;
              return (
                <li key={row.id} className="flex flex-col gap-2">
                  <Link href={`/fragrances/${f.slug}`} tabIndex={-1} aria-hidden="true">
                    <FragranceArtwork
                      name={f.name}
                      brand={f.brand.name}
                      concentrationShort={f.concentration.toUpperCase()}
                      year={f.release_year}
                      imageUrl={f.image_url}
                      familySlug={f.family?.slug}
                      size="compact"
                    />
                  </Link>
                  <Link
                    href={`/fragrances/${f.slug}`}
                    className="text-sm font-semibold hover:text-accent"
                  >
                    {f.name}
                  </Link>
                  <span className="text-xs text-fg-faint">
                    {row.last ? t("lastWorn", { date: day(row.last) }) : t("neverWorn")}
                  </span>
                </li>
              );
            })}
          </ul>
        </Block>
      ) : null}
    </div>
  );
}

function Figure({ label, value, hint }: { label: string; value: ReactNode; hint: string }) {
  return (
    <div className="flex flex-col gap-1 border-t border-line pt-3">
      <dt className="eyebrow">{label}</dt>
      <dd className="font-display text-[2rem] leading-none tabular-nums">{value}</dd>
      <dd className="text-xs text-fg-faint">{hint}</dd>
    </div>
  );
}

function Block({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3">
        <h3 className="text-h3">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Bar({ value, strong = false }: { value: number; strong?: boolean }) {
  return (
    <span aria-hidden="true" className="block h-1 w-full overflow-hidden rounded-full bg-line">
      <span
        className={cn("block h-full rounded-full", strong ? "bg-accent" : "bg-fg-faint")}
        style={{ width: `${Math.max(3, Math.round(value * 100))}%` }}
      />
    </span>
  );
}

function Bars({
  rows,
  total,
}: {
  rows: { key: string; label: string; value: number }[];
  total: number;
}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="flex flex-col gap-2.5">
      {rows.map((row, i) => (
        <li key={row.key} className="grid grid-cols-[7.5rem_1fr_3rem] items-center gap-3 text-sm">
          <span className="truncate text-fg-muted">{row.label}</span>
          <Bar value={row.value / max} strong={i === 0} />
          <span className="text-right text-xs text-fg-faint tabular-nums">
            {total ? `${Math.round((row.value / total) * 100)}%` : row.value}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Columns({
  items,
  max,
}: {
  items: { key: string; value: number; label: string; title: string }[];
  max: number;
}) {
  return (
    <ol className="flex h-36 items-end gap-1.5">
      {items.map((item, i) => (
        <li key={item.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
          <span className="sr-only">{item.title}</span>
          <span
            aria-hidden="true"
            title={item.title}
            className={cn(
              "w-full rounded-t-sm",
              item.value ? (i === items.length - 1 ? "bg-accent" : "bg-fg-faint/70") : "bg-line",
            )}
            style={{ height: item.value ? `${Math.max(6, (item.value / max) * 100)}%` : "2px" }}
          />
          <span aria-hidden="true" className="h-3 text-[0.625rem] text-fg-faint uppercase">
            {item.label}
          </span>
        </li>
      ))}
    </ol>
  );
}

function FragranceThumb({ f }: { f: FragranceCardData }) {
  return (
    <span className="w-9 shrink-0" aria-hidden="true">
      <FragranceArtwork
        name={f.name}
        brand={f.brand.name}
        concentrationShort={f.concentration.toUpperCase()}
        year={f.release_year}
        imageUrl={f.image_url}
        familySlug={f.family?.slug}
        size="thumb"
      />
    </span>
  );
}
