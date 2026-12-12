import { getFormatter, getLocale, getTranslations } from "next-intl/server";

import { familyTint } from "@/features/lists/tones";
import { Link } from "@/i18n/navigation";
import { localized } from "@/lib/localized";

import type { StatusEntry } from "../queries";

export const SHELF_SEGMENTS = ["designer", "niche", "middle_eastern", "luxury", "mass"] as const;
export type ShelfSegment = (typeof SHELF_SEGMENTS)[number];

const SEGMENT_COLOURS: Record<ShelfSegment, string> = {
  designer: "var(--color-fg-muted)",
  niche: "var(--color-accent)",
  middle_eastern: "#b86f4a",
  luxury: "#8a7a5c",
  mass: "var(--color-line-strong)",
};

const MIN_ENTRIES = 3;
const MIN_RATED = 3;

function top<T>(items: T[], key: (item: T) => string | null | undefined, limit: number) {
  const counts = new Map<string, { item: T; count: number }>();
  for (const item of items) {
    const k = key(item);
    if (!k) continue;
    const current = counts.get(k);
    if (current) current.count += 1;
    else counts.set(k, { item, count: 1 });
  }
  return [...counts.values()].sort((a, b) => b.count - a.count).slice(0, limit);
}

/**
 * A collection in numbers, computed from the entries already on the page (no
 * extra query). Each figure links to the matching filter. Hidden for tiny
 * collections, where percentages would say nothing.
 */
export async function CollectionStats({
  entries,
  hrefFor,
}: {
  entries: StatusEntry[];
  hrefFor: (filter: { brand?: string; family?: string; segment?: ShelfSegment }) => string;
}) {
  if (entries.length < MIN_ENTRIES) return null;
  const [t, tf, format, locale] = await Promise.all([
    getTranslations("Collection.stats"),
    getTranslations("Fragrance"),
    getFormatter(),
    getLocale(),
  ]);

  const bottles = entries.reduce((sum, e) => sum + Math.max(1, e.quantity ?? 1), 0);
  const houses = new Set(entries.map((e) => e.fragrance.brand.slug)).size;
  const rated = entries.filter((e) => e.rating !== null);
  const average =
    rated.length >= MIN_RATED
      ? rated.reduce((sum, e) => sum + Number(e.rating), 0) / rated.length
      : null;
  const brands = top(entries, (e) => e.fragrance.brand.slug, 5);
  const families = top(entries, (e) => e.fragrance.family?.slug, 4);
  const segments = SHELF_SEGMENTS.map((segment) => ({
    segment,
    count: entries.filter((e) => e.fragrance.brand.segment === segment).length,
  })).filter((s) => s.count > 0);
  const segmentTotal = segments.reduce((sum, s) => sum + s.count, 0);

  const figure = "flex flex-col gap-1";
  const value = "text-h2 leading-none text-fg tabular-nums";

  return (
    <section
      aria-label={t("label")}
      className="grid gap-8 border-b border-line pb-8 lg:grid-cols-12"
    >
      <dl className="grid grid-cols-3 gap-4 lg:col-span-4 lg:grid-cols-1 lg:gap-5">
        <div className={figure}>
          <dt className="eyebrow order-2">{t("bottles", { count: bottles })}</dt>
          <dd className={value}>{format.number(bottles)}</dd>
        </div>
        <div className={figure}>
          <dt className="eyebrow order-2">{t("houses", { count: houses })}</dt>
          <dd className={value}>{format.number(houses)}</dd>
        </div>
        <div className={figure}>
          <dt className="eyebrow order-2">
            {average === null ? t("ratedFew") : t("average", { count: rated.length })}
          </dt>
          <dd className={value}>
            {average === null
              ? "—"
              : format.number(average, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
          </dd>
        </div>
      </dl>

      <div className="flex flex-col gap-3 lg:col-span-4">
        <p className="eyebrow">{t("topHouses")}</p>
        <ol className="flex flex-col">
          {brands.map(({ item, count }) => (
            <li key={item.fragrance.brand.slug}>
              <Link
                href={hrefFor({ brand: item.fragrance.brand.slug })}
                className="flex items-baseline justify-between gap-3 border-b border-line py-1.5 text-sm text-fg hover:text-accent"
              >
                {item.fragrance.brand.name}
                <span className="folio">{count}</span>
              </Link>
            </li>
          ))}
        </ol>
      </div>

      <div className="flex flex-col gap-6 lg:col-span-4">
        {segmentTotal > 0 ? (
          <div className="flex flex-col gap-3">
            <p className="eyebrow">{t("kinds")}</p>
            <div className="flex h-2 overflow-hidden rounded-full" aria-hidden="true">
              {segments.map(({ segment, count }) => (
                <span
                  key={segment}
                  className="grow-bar"
                  style={{
                    width: `${(count / segmentTotal) * 100}%`,
                    background: SEGMENT_COLOURS[segment],
                  }}
                />
              ))}
            </div>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-muted">
              {segments.map(({ segment, count }) => (
                <li key={segment}>
                  <Link
                    href={hrefFor({ segment })}
                    className="flex items-center gap-1.5 hover:text-accent"
                  >
                    <span
                      aria-hidden="true"
                      className="size-2 rounded-full"
                      style={{ background: SEGMENT_COLOURS[segment] }}
                    />
                    {tf(`segments.${segment}`)} · {count}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {families.length > 0 ? (
          <div className="flex flex-col gap-3">
            <p className="eyebrow">{t("families")}</p>
            <ul className="flex flex-wrap gap-1.5">
              {families.map(({ item, count }) => {
                const family = item.fragrance.family!;
                return (
                  <li key={family.slug}>
                    <Link
                      href={hrefFor({ family: family.slug })}
                      className="chip inline-flex items-center gap-1.5 text-xs"
                      style={{ background: familyTint(family.slug, 22) }}
                    >
                      {localized(family, "name", locale) ?? family.name_en}
                      <span className="text-fg-muted tabular-nums">{count}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  );
}
