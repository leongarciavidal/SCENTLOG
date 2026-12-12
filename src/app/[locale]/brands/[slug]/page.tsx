import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";

import { FragranceCard } from "@/components/fragrance/FragranceCard";
import { FragranceGrid } from "@/components/fragrance/FragranceGrid";
import { Container } from "@/components/ui/Container";
import { Pagination } from "@/components/ui/Pagination";
import { RatingStars } from "@/components/ui/RatingStars";
import { BrandLogo } from "@/features/brands/components/BrandLogo";
import { resolveBrandLogo } from "@/features/brands/logo";
import { CatalogueFilters } from "@/features/fragrances/components/CatalogueFilters";
import {
  getBrandBySlug,
  getBrandCollections,
  getBrandProfile,
  getBrandShelves,
  getCatalogueFilterOptions,
  getFragranceCardBySlug,
  searchCatalogue,
  type FragranceCardData,
} from "@/features/fragrances/queries";
import {
  catalogueQuery,
  parseCatalogueParams,
  SEGMENTS,
} from "@/features/fragrances/search-params";
import { getRanking } from "@/features/ratings/queries";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { JsonLd } from "@/components/seo/JsonLd";
import { siteUrl } from "@/lib/env";
import { countryName, localized } from "@/lib/localized";
import { alternatesFor, openGraphFor } from "@/lib/seo";

type Props = PageProps<"/[locale]/brands/[slug]">;

/** Houses with more fragrances than this get the shelves above the catalogue. */
const SHELF_MIN = 8;

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const [brand, profile] = await Promise.all([getBrandBySlug(slug), getBrandProfile(slug)]);
  if (!brand || !profile) return {};
  const t = await getTranslations({ locale: locale as Locale, namespace: "Brands" });
  const country = countryName(brand.country, locale);
  const title = t("metaTitle_brand", { name: brand.name });
  const description =
    localized(brand, "description", locale) ??
    t(country ? "metaDescription_brand" : "metaDescription_brandNoCountry", {
      name: brand.name,
      count: profile.fragrance_count,
      country: country ?? "",
    });
  // Filtered or paginated views are useful to visitors but not to search engines.
  const filtered = Object.values(await searchParams).some((value) => value !== undefined);

  return {
    title,
    description,
    alternates: alternatesFor(locale, `/brands/${slug}`),
    openGraph: openGraphFor(locale, {
      title,
      description,
      // Only a file of our own choosing: Brandfetch images must not be fetched by bots.
      image: brand.logo_source === "official" ? brand.logo_url : null,
    }),
    twitter: { card: "summary_large_image", title, description },
    robots: filtered ? { index: false, follow: true } : undefined,
  };
}

export default async function BrandPage({ params, searchParams }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale as Locale);
  const filters = parseCatalogueParams(await searchParams);

  const [brand, profile] = await Promise.all([getBrandBySlug(slug), getBrandProfile(slug)]);
  if (!brand || !profile) notFound();
  const logo = resolveBrandLogo(brand);

  const browsing =
    Boolean(
      filters.q ||
      filters.family ||
      filters.concentration ||
      filters.accord ||
      filters.gender ||
      filters.line ||
      filters.collection,
    ) ||
    filters.sort !== "popular" ||
    filters.page > 1;
  const withShelves = !browsing && profile.fragrance_count > SHELF_MIN;

  const [t, tf, format, result, options, shelves, best, mostPopular, collections] =
    await Promise.all([
      getTranslations("Brands"),
      getTranslations("Fragrance"),
      getFormatter(),
      // `brand` and `segment` always come from the page, never from the URL.
      searchCatalogue({ ...filters, brand: brand.slug, segment: undefined, note: undefined }),
      getCatalogueFilterOptions(),
      withShelves ? getBrandShelves(brand.id) : null,
      withShelves && profile.rating_count > 0
        ? getRanking({
            kind: "best",
            brand: brand.slug,
            family: null,
            concentration: null,
            gender: null,
            page: 1,
            limit: 5,
          })
        : null,
      profile.most_popular ? getFragranceCardBySlug(profile.most_popular) : null,
      getBrandCollections(brand.id),
    ]);

  const description = localized(brand, "description", locale);
  const country = countryName(brand.country, locale);
  const path = `/brands/${brand.slug}`;
  const number = (value: number) => format.number(value);
  const years =
    profile.first_year && profile.last_year
      ? profile.first_year === profile.last_year
        ? t("releasedIn", { year: profile.first_year })
        : t("releasedBetween", { from: profile.first_year, to: profile.last_year })
      : null;

  const stats: { label: string; value: React.ReactNode; hint?: string; stars?: boolean }[] = [
    { label: t("stats.fragrances"), value: number(profile.fragrance_count) },
  ];
  if (profile.collection_entries > 0) {
    stats.push({
      label: t("stats.inCollections"),
      value: number(profile.collection_entries),
      hint: t("stats.collectors", { count: profile.collectors }),
    });
  }
  if (profile.review_count > 0) {
    stats.push({ label: t("stats.reviews"), value: number(profile.review_count) });
  }
  if (profile.rating_count > 0 && profile.rating_avg !== null) {
    stats.push({ label: t("stats.ratings"), value: number(profile.rating_count) });
    stats.push({
      label: t("stats.average"),
      value: format.number(profile.rating_avg, {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }),
      hint: t("stats.averageHint"),
      stars: true,
    });
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Brand",
        name: brand.name,
        url: `${siteUrl}/${locale}${path}`,
        ...(description ? { description } : {}),
        ...(brand.logo_source === "official" && brand.logo_url ? { logo: brand.logo_url } : {}),
        ...(brand.website_url ? { sameAs: [brand.website_url] } : {}),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: t("title"),
            item: `${siteUrl}/${locale}/brands`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: brand.name,
            item: `${siteUrl}/${locale}${path}`,
          },
        ],
      },
    ],
  };

  return (
    <>
      <JsonLd data={jsonLd} />

      {/* ---------------------------------------------------------------- Header */}
      <section className="border-b border-line">
        <Container className="flex flex-col gap-8 py-8 sm:py-12">
          <nav aria-label={t("breadcrumb")} className="folio relative z-10">
            <ol className="flex items-center gap-2">
              <li>
                <Link href="/brands" className="hover:text-fg">
                  {t("title")}
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li aria-current="page" className="text-fg-muted">
                {brand.name}
              </li>
            </ol>
          </nav>

          <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="flex flex-col gap-6 lg:col-span-7">
              <div className="flex flex-col gap-4">
                <p className="eyebrow text-accent">
                  {isSegment(brand.segment) ? tf(`segments.${brand.segment}`) : t("eyebrow")}
                </p>
                {/* Name, and the brand's logo to its right (below it when there is no room). */}
                <div className="flex flex-wrap items-center gap-x-8 gap-y-5 sm:gap-x-10">
                  <h1 className="text-display leading-none text-balance">{brand.name}</h1>
                  {logo ? (
                    <BrandLogo
                      key={logo.onLight}
                      logo={logo}
                      className="h-8 max-w-40 sm:h-10 sm:max-w-52 lg:h-12 lg:max-w-60"
                    />
                  ) : null}
                </div>
              </div>

              <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fg-muted">
                {[country, brand.founded_year ? t("founded", { year: brand.founded_year }) : null]
                  .filter(Boolean)
                  .map((item, index) => (
                    <li key={index} className="flex items-center gap-3">
                      {index > 0 ? (
                        <span aria-hidden="true" className="text-fg-faint">
                          ·
                        </span>
                      ) : null}
                      {item}
                    </li>
                  ))}
              </ul>

              {years ? <p className="-mt-3 text-sm text-fg-faint">{years}</p> : null}

              {description ? (
                <p className="max-w-2xl text-h3 leading-snug text-fg/90">{description}</p>
              ) : null}

              {brand.website_url ? (
                <a
                  href={brand.website_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link-underline self-start text-sm text-fg-muted"
                >
                  {t("website")} · {hostname(brand.website_url)} ↗
                </a>
              ) : null}
            </div>

            <div className="flex flex-col gap-6 lg:col-span-5 lg:border-l lg:border-line lg:pl-10">
              <dl className="grid grid-cols-2 gap-x-6 sm:grid-cols-3 lg:grid-cols-2">
                {stats.map((stat) => (
                  <div key={stat.label} className="flex flex-col gap-1 border-t border-line py-4">
                    <dt className="eyebrow order-2">{stat.label}</dt>
                    <dd className="order-1 flex items-baseline gap-2 text-h2 tabular-nums">
                      {stat.value}
                      {stat.stars && profile.rating_avg !== null ? (
                        <RatingStars
                          rating={profile.rating_avg}
                          label={tf("ratingLabel", {
                            rating: format.number(profile.rating_avg, {
                              minimumFractionDigits: 1,
                              maximumFractionDigits: 1,
                            }),
                          })}
                          className="origin-left scale-90"
                        />
                      ) : null}
                    </dd>
                    {stat.hint ? (
                      <dd className="order-3 text-xs text-fg-faint">{stat.hint}</dd>
                    ) : null}
                  </div>
                ))}
              </dl>
              {mostPopular ? (
                <p className="flex flex-col gap-1 border-t border-line pt-4">
                  <span className="eyebrow">{t("stats.mostPopular")}</span>
                  <Link
                    href={`/fragrances/${mostPopular.slug}`}
                    className="text-h3 hover:text-accent"
                  >
                    {mostPopular.name}
                    <span className="ml-2 align-middle text-xs text-fg-faint">
                      {tf(`concentration.${mostPopular.concentration}`)}
                    </span>
                  </Link>
                </p>
              ) : null}
            </div>
          </div>
        </Container>
      </section>

      {/* --------------------------------------------------------------- Shelves */}
      {withShelves ? (
        <>
          <Shelf
            id="brand-popular"
            title={t("shelves.popular")}
            items={shelves?.popular ?? []}
            href={path}
          />
          <Shelf
            id="brand-best"
            title={t("shelves.best")}
            hint={t("shelves.bestHint")}
            items={(best?.items ?? []).map((item) => item.fragrance)}
            href={`${path}?sort=rating#catalogue`}
            linkLabel={t("shelves.seeAll")}
          />
          <Shelf
            id="brand-recent"
            title={t("shelves.recent")}
            items={shelves?.recent ?? []}
            href={`${path}?sort=newest#catalogue`}
            linkLabel={t("shelves.seeAll")}
          />
          {profile.lines.length > 0 ? (
            <section aria-labelledby="brand-lines" className="border-b border-line">
              <Container className="flex flex-col gap-5 py-8 sm:py-10">
                <h2 id="brand-lines" className="section-title">
                  {t("shelves.lines")}
                </h2>
                <ul className="flex flex-wrap gap-2">
                  {profile.lines.map((line) => (
                    <li key={line.slug}>
                      <Link
                        href={`${path}?line=${line.slug}#catalogue`}
                        className="inline-flex h-9 items-center gap-2 rounded-sm border border-line-strong px-3 text-sm text-fg-muted transition-colors hover:border-fg hover:text-fg"
                      >
                        {line.name}
                        <span className="text-xs text-fg-faint tabular-nums">{line.count}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Container>
            </section>
          ) : null}
        </>
      ) : null}

      {collections.length > 0 ? (
        <section aria-labelledby="brand-collections" className="border-b border-line">
          <Container className="flex flex-col gap-5 py-8 sm:py-10">
            <h2 id="brand-collections" className="section-title">
              {t("shelves.collections")}
            </h2>
            <ul className="flex flex-wrap gap-2">
              {collections.map((line) => (
                <li key={line.slug}>
                  <Link
                    href={`${path}?collection=${line.slug}#catalogue`}
                    aria-current={filters.collection === line.slug ? "true" : undefined}
                    className="inline-flex h-9 items-center gap-2 rounded-sm border border-line-strong px-3 text-sm text-fg-muted transition-colors hover:border-fg hover:text-fg aria-[current]:border-fg aria-[current]:text-fg"
                  >
                    {line.name}
                    {line.tier === "private" ? (
                      <span className="rounded-full border border-accent px-1.5 text-[0.65rem] tracking-wide text-accent uppercase">
                        {t("privateLine")}
                      </span>
                    ) : null}
                    <span className="text-xs text-fg-faint tabular-nums">{line.count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Container>
        </section>
      ) : null}

      {/* ------------------------------------------------------------- Catalogue */}
      <section id="catalogue" aria-labelledby="catalogue-title" className="scroll-mt-16">
        <Container className="py-10 sm:py-12">
          <div className="mb-6 flex items-end justify-between gap-6 border-b border-rule pb-4">
            <h2 id="catalogue-title" className="text-h2">
              {t("allFragrances", { name: brand.name })}
            </h2>
            {result.status === "ok" ? (
              <p className="shrink-0 text-sm text-fg-faint tabular-nums" aria-live="polite">
                {t("count", { count: result.data.total })}
              </p>
            ) : null}
          </div>

          {profile.fragrance_count > 1 ? (
            <div className="mb-8">
              <CatalogueFilters
                key={JSON.stringify(filters)}
                params={filters}
                options={options}
                path={path}
                scope={{
                  families: profile.families.map((f) => f.slug),
                  concentrations: profile.concentrations.map((c) => c.code),
                  genders: profile.genders.map((g) => g.code),
                  accords: profile.accords.map((a) => a.code),
                  lines: profile.lines,
                }}
              />
            </div>
          ) : null}

          {result.status !== "ok" ? (
            <p role="alert" className="border-l border-danger pl-4 text-sm text-fg-muted">
              {t("loadError")}
            </p>
          ) : result.data.items.length === 0 ? (
            <p className="py-6 text-h3 text-fg-muted">
              {profile.fragrance_count === 0 ? t("empty") : t("noMatches")}
            </p>
          ) : (
            <div className="flex flex-col gap-10">
              <FragranceGrid items={result.data.items} showReviews />
              <Pagination
                page={filters.page}
                pageCount={result.data.pageCount}
                hrefForPage={(page) =>
                  `${path}${catalogueQuery({ ...filters, brand: undefined, page })}#catalogue`
                }
              />
            </div>
          )}
        </Container>
      </section>
    </>
  );
}

function isSegment(value: string | null): value is (typeof SEGMENTS)[number] {
  return (SEGMENTS as readonly (string | null)[]).includes(value);
}

function hostname(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** A titled row of fragrance cards; hidden when there is nothing to show. */
function Shelf({
  id,
  title,
  hint,
  items,
  href,
  linkLabel,
}: {
  id: string;
  title: string;
  hint?: string;
  items: FragranceCardData[];
  href: string;
  linkLabel?: string;
}) {
  // A shelf of one or two looks like a gap: the catalogue below covers them.
  if (items.length < 3) return null;
  return (
    <section aria-labelledby={id} className="border-b border-line">
      <Container className="flex flex-col gap-6 py-8 sm:py-10">
        <div className="flex items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 id={id} className="section-title">
              {title}
            </h2>
            {hint ? <p className="text-xs text-fg-faint">{hint}</p> : null}
          </div>
          {linkLabel ? (
            <Link href={href} className="shrink-0 text-xs text-fg-faint hover:text-fg">
              {linkLabel} →
            </Link>
          ) : null}
        </div>
        {/* Swipeable on phones, a five-column row from tablets up. */}
        <ol className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-5">
          {items.map((fragrance, index) => (
            <li
              key={fragrance.id}
              className={
                index >= 3
                  ? "w-[42%] shrink-0 snap-start sm:hidden sm:w-auto lg:block"
                  : "w-[42%] shrink-0 snap-start sm:w-auto"
              }
            >
              <FragranceCard fragrance={fragrance} showReviews />
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
