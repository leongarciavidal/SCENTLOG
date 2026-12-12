import type { Metadata } from "next";
import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";

import { FragranceGrid } from "@/components/fragrance/FragranceGrid";
import { Container } from "@/components/ui/Container";
import { Pagination } from "@/components/ui/Pagination";
import { CatalogueFilters } from "@/features/fragrances/components/CatalogueFilters";
import {
  getCatalogueFilterOptions,
  getFuzzyMatches,
  getNoteBySlug,
  searchCatalogue,
} from "@/features/fragrances/queries";
import { catalogueQuery, parseCatalogueParams } from "@/features/fragrances/search-params";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { alternatesFor } from "@/lib/seo";
import { countryName, localized } from "@/lib/localized";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/fragrances">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "Catalogue" });
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: alternatesFor(locale, "/fragrances"),
  };
}

export default async function CataloguePage({
  params,
  searchParams,
}: PageProps<"/[locale]/fragrances">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const filters = parseCatalogueParams(await searchParams);

  const [t, result, options, note] = await Promise.all([
    getTranslations("Catalogue"),
    searchCatalogue(filters),
    getCatalogueFilterOptions(),
    filters.note ? getNoteBySlug(filters.note) : null,
  ]);
  const activeLocale = await getLocale();
  // Nothing word for word: offer close matches (typos) instead of a dead end.
  const fuzzy =
    result.status === "ok" && result.data.items.length === 0 && filters.q
      ? await getFuzzyMatches(filters.q)
      : [];
  // Filters set from Discover (no select of their own): removable chips.
  const chips = [
    filters.note
      ? {
          key: "note",
          label: t("noteFilter", {
            note: note ? (localized(note, "name", activeLocale) ?? filters.note) : filters.note,
          }),
          href: catalogueQuery({ ...filters, note: undefined, page: 1 }),
        }
      : null,
    filters.country
      ? {
          key: "country",
          label: t("countryFilter", {
            country: countryName(filters.country, activeLocale) ?? filters.country,
          }),
          href: catalogueQuery({ ...filters, country: undefined, page: 1 }),
        }
      : null,
    filters.season
      ? {
          key: "season",
          label: t(`seasonFilter.${filters.season}`),
          href: catalogueQuery({ ...filters, season: undefined, page: 1 }),
        }
      : null,
    filters.time
      ? {
          key: "time",
          label: t(`timeFilter.${filters.time}`),
          href: catalogueQuery({ ...filters, time: undefined, page: 1 }),
        }
      : null,
  ].filter((chip) => chip !== null);

  return (
    <Container className="py-10 sm:py-12">
      <header className="mb-8 flex items-end justify-between gap-6">
        <div className="flex flex-col gap-3">
          <p className="eyebrow">{t("eyebrow")}</p>
          <h1 className="text-display">{t("title")}</h1>
        </div>
        {result.status === "ok" ? (
          <p className="folio shrink-0" aria-live="polite">
            {t("count", { count: result.data.total })}
          </p>
        ) : null}
      </header>

      <div className="mb-12 flex flex-col gap-5">
        <CatalogueFilters key={JSON.stringify(filters)} params={filters} options={options} />
        {chips.length > 0 ? (
          <ul className="flex flex-wrap gap-2">
            {chips.map((chip) => (
              <li key={chip.key}>
                <Link
                  href={`/fragrances${chip.href}`}
                  aria-label={`${t("removeFilter")}: ${chip.label}`}
                  className="inline-flex items-center gap-3 bg-fg px-3 py-1.5 text-sm text-canvas transition-colors hover:bg-accent"
                >
                  {chip.label}
                  <span aria-hidden="true" className="opacity-70">
                    ×
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
        {filters.season || filters.time ? (
          <p className="max-w-2xl text-xs text-fg-faint">{t("wearHint")}</p>
        ) : null}
      </div>

      {result.status === "error" ? (
        <p role="alert" className="border-l border-danger pl-4 text-sm text-fg-muted">
          {result.message}
        </p>
      ) : null}

      {result.status === "ok" && result.data.items.length === 0 ? (
        fuzzy.length > 0 ? (
          <div className="flex flex-col gap-8">
            <div className="flex flex-col gap-2 border-l-2 border-accent pl-4">
              <p className="text-h3 text-fg">{t("fuzzyTitle", { query: filters.q })}</p>
              <p className="text-sm text-fg-muted">{t("fuzzyHint")}</p>
            </div>
            <FragranceGrid items={fuzzy} morph={false} />
          </div>
        ) : (
          <div className="flex flex-col gap-4 py-10">
            <p className="text-h3 text-fg-muted">{t("empty")}</p>
            <p className="text-sm text-fg-faint">{t("emptyHint")}</p>
            <p className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
              <Link href="/fragrances" className="link-underline text-fg-muted">
                {t("clear")}
              </Link>
              <Link href="/discover" className="link-underline text-fg-muted">
                {t("emptyDiscover")}
              </Link>
            </p>
          </div>
        )
      ) : null}

      {result.status === "ok" && result.data.items.length > 0 ? (
        <div className="flex flex-col gap-10">
          <FragranceGrid items={result.data.items} />
          <Pagination
            page={filters.page}
            pageCount={result.data.pageCount}
            hrefForPage={(page) => `/fragrances${catalogueQuery({ ...filters, page })}`}
          />
        </div>
      ) : null}
    </Container>
  );
}
