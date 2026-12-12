import { getFormatter, getLocale, getTranslations } from "next-intl/server";

import type { CONCENTRATIONS } from "@/features/fragrances/catalogue-options";
import { familyTint } from "@/features/lists/tones";
import { Link } from "@/i18n/navigation";
import { countryName, localized } from "@/lib/localized";

import type { DiscoverFacets } from "../queries";

const SEGMENTS = ["designer", "niche", "middle_eastern", "luxury"] as const;
const WEAR = ["spring", "summer", "autumn", "winter", "day", "night"] as const;

/**
 * Ways into the catalogue by what a fragrance is: family, notes, house type,
 * country, concentration and, when reviewers have voted, season and time of
 * day. Every entry links to the catalogue with that filter; counts are real.
 */
export async function ExploreAtlas({ facets }: { facets: DiscoverFacets }) {
  const [t, tf, format, locale] = await Promise.all([
    getTranslations("Discover.explore"),
    getTranslations("Fragrance"),
    getFormatter(),
    getLocale(),
  ]);
  const wearTotal = WEAR.reduce((sum, key) => sum + (facets.wear[key] ?? 0), 0);

  return (
    <div className="grid gap-x-12 gap-y-12 lg:grid-cols-12">
      <Facet title={t("families")} className="lg:col-span-7">
        <ul className="grid grid-cols-2 gap-px overflow-hidden border border-line bg-line sm:grid-cols-3">
          {facets.families.slice(0, 12).map((family) => (
            <li key={family.slug}>
              <Link
                href={`/fragrances?family=${family.slug}`}
                className="group flex h-full flex-col justify-between gap-6 p-3.5 transition-[filter] hover:brightness-110 sm:p-4"
                style={{ background: familyTint(family.slug, 22) }}
              >
                <span className="text-sm leading-snug font-semibold text-fg">
                  {localized(family, "name", locale) ?? family.name_en}
                </span>
                <span className="folio flex items-center justify-between text-fg-muted">
                  {format.number(family.count)}
                  <span
                    aria-hidden="true"
                    className="translate-x-0 opacity-0 transition-[opacity,translate] group-hover:translate-x-0.5 group-hover:opacity-100"
                  >
                    →
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Facet>

      <Facet title={t("notes")} className="lg:col-span-5">
        <ul className="flex flex-wrap gap-2">
          {facets.notes.slice(0, 24).map((note) => (
            <li key={note.slug}>
              <Link href={`/fragrances?note=${note.slug}`} className="chip inline-block">
                {localized(note, "name", locale) ?? note.name_en}
              </Link>
            </li>
          ))}
        </ul>
      </Facet>

      <Facet title={t("houses")} className="lg:col-span-4">
        <ul className="flex flex-col">
          {SEGMENTS.map((segment) => (
            <li key={segment} className="border-b border-line">
              <Link
                href={`/fragrances?segment=${segment}`}
                className="flex items-baseline justify-between gap-4 py-2.5 text-fg-muted hover:text-fg"
              >
                <span className="text-h3">{tf(`segments.${segment}`)}</span>
                <span aria-hidden="true">→</span>
              </Link>
            </li>
          ))}
          <li>
            <Link href="/brands" className="link-underline mt-3 inline-block text-sm text-fg-muted">
              {t("allHouses")}
            </Link>
          </li>
        </ul>
      </Facet>

      <Facet title={t("countries")} className="lg:col-span-4">
        <ul className="grid grid-cols-2 gap-x-6">
          {facets.countries.slice(0, 10).map((country) => (
            <li key={country.code} className="border-b border-line">
              <Link
                href={`/fragrances?country=${country.code}`}
                className="flex items-baseline justify-between gap-3 py-2 text-sm text-fg-muted hover:text-fg"
              >
                <span className="truncate">{countryName(country.code, locale)}</span>
                <span className="folio">{format.number(country.fragrances)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Facet>

      <div className="flex flex-col gap-12 lg:col-span-4">
        <Facet title={t("concentration")}>
          <ul className="flex flex-wrap gap-2">
            {facets.concentrations.map((c) => (
              <li key={c.code}>
                <Link href={`/fragrances?concentration=${c.code}`} className="chip inline-block">
                  {tf(`concentration.${c.code as (typeof CONCENTRATIONS)[number]}`)}
                </Link>
              </li>
            ))}
          </ul>
        </Facet>

        <Facet title={t("wear")}>
          {wearTotal === 0 ? (
            <p className="text-sm leading-relaxed text-fg-faint">{t("wearEmpty")}</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {WEAR.filter((key) => facets.wear[key] > 0).map((key) => (
                <li key={key}>
                  <Link
                    href={`/fragrances?${key === "day" || key === "night" ? "time" : "season"}=${key}`}
                    className="chip inline-flex items-center gap-2"
                  >
                    {t(`wearOptions.${key}`)}
                    <span className="folio">{facets.wear[key]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Facet>
      </div>
    </div>
  );
}

function Facet({
  title,
  className,
  children,
}: {
  title: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={className}>
      <h3 className="eyebrow mb-4">{title}</h3>
      {children}
    </section>
  );
}
