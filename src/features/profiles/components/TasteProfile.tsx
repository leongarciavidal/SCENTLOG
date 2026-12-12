import { getFormatter, getLocale, getTranslations } from "next-intl/server";

import { familyTint } from "@/features/lists/tones";
import { Link } from "@/i18n/navigation";
import { localized } from "@/lib/localized";

import type { ProfileTaste } from "../queries";

const SEGMENTS = ["designer", "niche", "middle_eastern", "mass"] as const;
const SEGMENT_COLOURS: Record<(typeof SEGMENTS)[number], string> = {
  designer: "var(--color-fg-muted)",
  niche: "var(--color-accent)",
  middle_eastern: "#b86f4a",
  mass: "var(--color-line-strong)",
};

/**
 * A person's taste at a glance, from their own diary: favourite families,
 * notes and houses, how they rate, and what kind of houses they own. Every
 * part needs enough entries to say something; otherwise it is left out.
 */
export async function TasteProfile({
  taste,
  name,
  compact = false,
}: {
  taste: ProfileTaste;
  /** Display name for sentences ("Ana rates generously"); null = the viewer. */
  name: string | null;
  compact?: boolean;
}) {
  const [t, tf, format, locale] = await Promise.all([
    getTranslations("Taste"),
    getTranslations("Fragrance"),
    getFormatter(),
    getLocale(),
  ]);
  const owned = taste.statuses.owned + taste.statuses.finished;
  const segTotal = SEGMENTS.reduce((sum, s) => sum + taste.segments[s], 0);
  const familyTotal = taste.families.reduce((sum, f) => sum + f.count, 0);
  const style =
    taste.rated < 5 || taste.rating_avg === null
      ? null
      : taste.rating_avg >= 4
        ? "generous"
        : taste.rating_avg <= 3
          ? "demanding"
          : "balanced";
  const maxDist = Math.max(1, ...taste.rating_dist);

  const hasAnything = taste.families.length > 0 || style !== null || segTotal >= 3;
  if (!hasAnything) return null;

  return (
    <div className="flex flex-col gap-7">
      {taste.families.length > 0 ? (
        <div className="flex flex-col gap-3">
          <p className="eyebrow">{t("families")}</p>
          <ul className="flex flex-col gap-2">
            {taste.families.slice(0, compact ? 4 : 6).map((family) => (
              <li key={family.slug}>
                <Link
                  href={`/fragrances?family=${family.slug}`}
                  className="group relative flex items-center justify-between overflow-hidden rounded-sm px-3 py-2 text-sm"
                >
                  <span
                    aria-hidden="true"
                    className="grow-bar absolute inset-y-0 left-0"
                    style={{
                      width: `${Math.max(12, (family.count / familyTotal) * 100)}%`,
                      background: familyTint(family.slug, 38),
                    }}
                  />
                  <span className="relative text-fg group-hover:text-accent">
                    {localized(family, "name", locale) ?? family.name_en}
                  </span>
                  <span className="folio relative text-fg-muted">
                    {format.number(family.count / familyTotal, { style: "percent" })}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {taste.notes.length > 0 ? (
        <div className="flex flex-col gap-3">
          <p className="eyebrow">{t("notes")}</p>
          <ul className="flex flex-wrap gap-1.5">
            {taste.notes.slice(0, compact ? 6 : 8).map((note) => (
              <li key={note.slug}>
                <Link href={`/fragrances?note=${note.slug}`} className="chip inline-block text-xs">
                  {localized(note, "name", locale) ?? note.name_en}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {taste.brands.length > 0 && !compact ? (
        <div className="flex flex-col gap-3">
          <p className="eyebrow">{t("houses")}</p>
          <ol className="flex flex-col">
            {taste.brands.slice(0, 5).map((brand) => (
              <li
                key={brand.slug}
                className="flex items-baseline justify-between gap-3 border-b border-line py-1.5 text-sm"
              >
                <Link href={`/brands/${brand.slug}`} className="text-fg hover:text-accent">
                  {brand.name}
                </Link>
                <span className="folio">{brand.count}</span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      {segTotal >= 3 ? (
        <div className="flex flex-col gap-3">
          <p className="eyebrow">{t("segments", { count: owned })}</p>
          <div className="flex h-2 overflow-hidden rounded-full" aria-hidden="true">
            {SEGMENTS.filter((s) => taste.segments[s] > 0).map((s) => (
              <span
                key={s}
                style={{
                  width: `${(taste.segments[s] / segTotal) * 100}%`,
                  background: SEGMENT_COLOURS[s],
                }}
              />
            ))}
          </div>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-muted">
            {SEGMENTS.filter((s) => taste.segments[s] > 0).map((s) => (
              <li key={s} className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full"
                  style={{ background: SEGMENT_COLOURS[s] }}
                />
                {tf(`segments.${s}`)} ·{" "}
                {format.number(taste.segments[s] / segTotal, { style: "percent" })}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {style ? (
        <div className="flex flex-col gap-3">
          <p className="eyebrow">{t("ratingStyle")}</p>
          <p className="text-sm text-fg">
            {name ? t(`style.${style}`, { name }) : t(`styleSelf.${style}`)}{" "}
            <span className="text-fg-faint">
              {t("styleDetail", {
                avg: format.number(taste.rating_avg ?? 0, {
                  maximumFractionDigits: 1,
                  minimumFractionDigits: 1,
                }),
                count: taste.rated,
              })}
            </span>
          </p>
          <div className="flex h-10 items-end gap-0.5" aria-hidden="true">
            {taste.rating_dist.map((n, i) => (
              <span
                key={i}
                className="flex-1 rounded-t-sm bg-accent/70"
                style={{ height: `${Math.max(4, (n / maxDist) * 100)}%`, opacity: n ? 1 : 0.25 }}
              />
            ))}
          </div>
          <p className="folio flex justify-between" aria-hidden="true">
            <span>0,5</span>
            <span>5</span>
          </p>
        </div>
      ) : null}
    </div>
  );
}
