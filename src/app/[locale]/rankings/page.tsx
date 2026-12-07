import type { Metadata } from "next";
import Form from "next/form";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";

import { FragranceArtwork } from "@/components/fragrance/FragranceArtwork";
import { Container } from "@/components/ui/Container";
import { Pagination } from "@/components/ui/Pagination";
import { RatingStars } from "@/components/ui/RatingStars";
import { hasDemoContent } from "@/features/demo/queries";
import { CONCENTRATIONS, GENDERS } from "@/features/fragrances/search-params";
import { ratingFormatter } from "@/features/ratings/components/CommunityRating";
import { RANKING_KINDS, getRanking, type RankingKind } from "@/features/ratings/queries";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { localized } from "@/lib/localized";
import { alternatesFor, openGraphFor } from "@/lib/seo";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

type Props = PageProps<"/[locale]/rankings">;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function parse(sp: Record<string, string | string[] | undefined>) {
  const kindParam = first(sp.kind);
  const kind: RankingKind = (RANKING_KINDS as readonly string[]).includes(kindParam ?? "")
    ? (kindParam as RankingKind)
    : "best";
  const slug = (v: string | undefined) => (v && /^[a-z0-9-]{1,80}$/.test(v) ? v : null);
  const conc = first(sp.concentration);
  const gender = first(sp.gender);
  return {
    kind,
    brand: slug(first(sp.brand)),
    family: slug(first(sp.family)),
    concentration: (CONCENTRATIONS as readonly string[]).includes(conc ?? "")
      ? (conc as (typeof CONCENTRATIONS)[number])
      : null,
    gender: (GENDERS as readonly string[]).includes(gender ?? "") ? (gender ?? null) : null,
    page: Math.max(1, Math.min(200, Number.parseInt(first(sp.page) ?? "1", 10) || 1)),
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "Rankings" });
  return {
    title: t("title"),
    description: t("description"),
    alternates: alternatesFor(locale, "/rankings"),
    openGraph: openGraphFor(locale, { title: t("title"), description: t("description") }),
  };
}

export default async function RankingsPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const filters = parse(await searchParams);

  const supabase = await createClient();
  const [t, tf, tr, td, format, ranking, brands, families, demoNote] = await Promise.all([
    getTranslations("Rankings"),
    getTranslations("Fragrance"),
    getTranslations("Ratings"),
    getTranslations("Demo"),
    getFormatter(),
    getRanking(filters),
    supabase.from("brands").select("slug, name").order("name").limit(1000),
    supabase.from("fragrance_families").select("slug, name_en, name_es").order("slug"),
    hasDemoContent(),
  ]);
  const fmt = ratingFormatter(format);

  const hrefFor = (next: Partial<typeof filters>) => {
    const merged = { ...filters, page: 1, ...next };
    const q = new URLSearchParams();
    if (merged.kind !== "best") q.set("kind", merged.kind);
    for (const key of ["brand", "family", "concentration", "gender"] as const) {
      if (merged[key]) q.set(key, merged[key] as string);
    }
    if (merged.page > 1) q.set("page", String(merged.page));
    const qs = q.toString();
    return `/rankings${qs ? `?${qs}` : ""}`;
  };
  const hasFilters = Boolean(
    filters.brand || filters.family || filters.concentration || filters.gender,
  );
  const selectClass =
    "h-9 border-0 border-b border-line-strong bg-transparent px-0 text-sm font-normal tracking-normal text-fg normal-case [font-stretch:100%] focus:border-accent focus:outline-none";

  return (
    <>
      <section className="border-b border-line">
        <Container className="flex flex-col gap-4 pt-10 sm:pt-12">
          <p className="eyebrow text-accent">{t("eyebrow")}</p>
          <h1 className="font-serif text-display">{t("title")}</h1>
          {demoNote ? <p className="text-xs text-fg-faint">{td("ratingsNote")}</p> : null}
          <nav aria-label={t("kindsLabel")} className="-mx-4 mt-4 overflow-x-auto px-4">
            <ul className="flex gap-6 whitespace-nowrap">
              {RANKING_KINDS.map((kind) => (
                <li key={kind}>
                  <Link
                    href={hrefFor({ kind })}
                    aria-current={kind === filters.kind ? "page" : undefined}
                    className={cn(
                      "inline-block border-b-2 pb-3 text-xs font-semibold tracking-[0.12em] uppercase",
                      kind === filters.kind
                        ? "border-accent text-fg"
                        : "border-transparent text-fg-faint hover:text-fg",
                    )}
                  >
                    {t(`kinds.${kind}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </Container>
      </section>

      <Container className="flex flex-col gap-8 py-8 sm:py-10">
        <p className="max-w-3xl text-sm leading-relaxed text-fg-muted">
          {t(`method.${filters.kind}`)}
        </p>

        <Form
          action={`/${locale}/rankings`}
          className="flex flex-wrap items-end gap-3"
          aria-label={t("filters")}
        >
          {filters.kind !== "best" ? (
            <input type="hidden" name="kind" value={filters.kind} />
          ) : null}
          <label className="eyebrow flex flex-col gap-1.5">
            {t("brand")}
            <select name="brand" defaultValue={filters.brand ?? ""} className={selectClass}>
              <option value="">{t("any")}</option>
              {(brands.data ?? []).map((b) => (
                <option key={b.slug} value={b.slug}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
          <label className="eyebrow flex flex-col gap-1.5">
            {t("family")}
            <select name="family" defaultValue={filters.family ?? ""} className={selectClass}>
              <option value="">{t("any")}</option>
              {(families.data ?? []).map((f) => (
                <option key={f.slug} value={f.slug}>
                  {localized(f, "name", locale)}
                </option>
              ))}
            </select>
          </label>
          <label className="eyebrow flex flex-col gap-1.5">
            {t("concentration")}
            <select
              name="concentration"
              defaultValue={filters.concentration ?? ""}
              className={selectClass}
            >
              <option value="">{t("any")}</option>
              {CONCENTRATIONS.map((c) => (
                <option key={c} value={c}>
                  {tf(`concentration.${c}`)}
                </option>
              ))}
            </select>
          </label>
          <label className="eyebrow flex flex-col gap-1.5">
            {t("gender")}
            <select name="gender" defaultValue={filters.gender ?? ""} className={selectClass}>
              <option value="">{t("any")}</option>
              {GENDERS.map((g) => (
                <option key={g} value={g}>
                  {tf(`genders.${g}`)}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            className="font-condensed h-9 border border-fg px-4 text-[0.8125rem] font-semibold tracking-[0.08em] text-fg uppercase hover:bg-fg hover:text-canvas"
          >
            {t("apply")}
          </button>
          {hasFilters ? (
            <Link
              href={hrefFor({ brand: null, family: null, concentration: null, gender: null })}
              className="pb-2 text-xs text-fg-faint hover:text-fg"
            >
              {t("clear")}
            </Link>
          ) : null}
        </Form>

        {ranking.items.length === 0 ? (
          <p className="max-w-lg font-serif text-h3 text-fg-muted italic">
            {hasFilters ? t("emptyFiltered") : t("empty")}
          </p>
        ) : (
          <ol className="flex flex-col divide-y divide-line border-y border-rule">
            {ranking.items.map(({ position, votes, average, fragrance }) => (
              <li key={fragrance.id}>
                <Link
                  href={`/fragrances/${fragrance.slug}`}
                  className="group grid grid-cols-[2rem_3.5rem_minmax(0,1fr)] items-center gap-3 py-3 sm:grid-cols-[2.5rem_4rem_minmax(0,1fr)_auto] sm:gap-5"
                >
                  <span className="numeral text-right text-[1.75rem] text-accent italic">
                    {position}
                  </span>
                  <FragranceArtwork
                    name={fragrance.name}
                    brand={fragrance.brand.name}
                    concentrationShort={fragrance.concentration.toUpperCase()}
                    year={fragrance.release_year}
                    imageUrl={fragrance.image_url}
                    familySlug={fragrance.family?.slug}
                    size="thumb"
                  />
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="eyebrow truncate">{fragrance.brand.name}</span>
                    <span className="truncate font-serif text-[1.25rem] leading-tight text-fg group-hover:text-accent">
                      {fragrance.name}
                    </span>
                    <span className="text-xs text-fg-faint">
                      {tf(`concentration.${fragrance.concentration}`)}
                      {fragrance.release_year ? ` · ${fragrance.release_year}` : null}
                    </span>
                    <span className="mt-1 flex items-center gap-2 text-xs text-fg-muted sm:hidden">
                      <span className="numeral text-[1.125rem] text-fg">{fmt(average)}</span>
                      <RatingStars
                        rating={average}
                        label={tr("averageLabel", { rating: fmt(average) })}
                      />
                      <span className="text-fg-faint">{tr("count", { count: votes })}</span>
                    </span>
                  </span>
                  <span className="hidden flex-col items-end gap-1 sm:flex">
                    <span className="flex items-center gap-2">
                      <RatingStars
                        rating={average}
                        label={tr("averageLabel", { rating: fmt(average) })}
                      />
                      <span className="numeral w-14 text-right text-[2rem] leading-none text-fg">
                        {fmt(average)}
                      </span>
                    </span>
                    <span className="text-xs text-fg-faint">{tr("count", { count: votes })}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        )}

        <Pagination
          page={filters.page}
          pageCount={ranking.pageCount}
          hrefForPage={(p) => hrefFor({ page: p })}
        />
      </Container>
    </>
  );
}
