import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFormatter, getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { z } from "zod";

import { FragranceCard } from "@/components/fragrance/FragranceCard";
import { buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Pagination } from "@/components/ui/Pagination";
import { RatingStars } from "@/components/ui/RatingStars";
import { getCurrentUser } from "@/features/auth/session";
import { getEntriesByStatus } from "@/features/diary/queries";
import { normalizeSearch } from "@/features/fragrances/search-params";
import { ProfileEmpty } from "@/features/profiles/components/ProfileSection";
import { loadProfile } from "@/features/profiles/load";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { localized } from "@/lib/localized";

type Props = PageProps<"/[locale]/[username]/collection">;

const SORTS = ["recent", "name", "brand", "rating"] as const;
const PAGE_SIZE = 30;

const querySchema = z.object({
  q: z.string().trim().max(100).catch(""),
  family: z
    .string()
    .regex(/^[a-z0-9-]+$/)
    .optional()
    .catch(undefined),
  year: z.literal("current").optional().catch(undefined),
  sort: z.enum(SORTS).catch("recent"),
  page: z.coerce.number().int().min(1).max(1000).catch(1),
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, username } = await params;
  const profile = await loadProfile(username);
  if (!profile) return {};
  const t = await getTranslations({ locale: locale as Locale, namespace: "Collection" });
  return { title: t("metaTitle", { name: profile.display_name || profile.username }) };
}

export default async function CollectionPage({ params, searchParams }: Props) {
  const { locale, username } = await params;
  setRequestLocale(locale as Locale);
  const profile = await loadProfile(username);
  if (!profile) notFound();

  const raw = await searchParams;
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const query = querySchema.parse({
    q: first(raw.q) ?? "",
    family: first(raw.family) || undefined,
    year: first(raw.year) || undefined,
    sort: first(raw.sort) ?? "recent",
    page: first(raw.page) ?? 1,
  });

  const [t, td, format, currentLocale, viewer, entries] = await Promise.all([
    getTranslations("Collection"),
    getTranslations("Diary"),
    getFormatter(),
    getLocale(),
    getCurrentUser(),
    getEntriesByStatus(profile.id, "owned"),
  ]);
  const isOwn = viewer?.id === profile.id;

  // Families present in this collection (for the filter).
  const families = new Map<string, string>();
  for (const e of entries) {
    if (e.fragrance.family) {
      families.set(
        e.fragrance.family.slug,
        localized(e.fragrance.family, "name", currentLocale) ?? e.fragrance.family.slug,
      );
    }
  }

  const words = normalizeSearch(query.q).split(/\s+/).filter(Boolean);
  const yearStart = `${new Date().getUTCFullYear()}-01-01`;
  let items = entries.filter((e) => {
    if (query.family && e.fragrance.family?.slug !== query.family) return false;
    if (query.year && e.added_on < yearStart) return false;
    if (words.length) {
      const haystack = normalizeSearch(
        `${e.fragrance.name} ${e.fragrance.brand.name} ${e.fragrance.concentration}`,
      );
      if (!words.every((w) => haystack.includes(w))) return false;
    }
    return true;
  });
  const collator = new Intl.Collator(currentLocale);
  if (query.sort === "name")
    items = [...items].sort((a, b) => collator.compare(a.fragrance.name, b.fragrance.name));
  if (query.sort === "brand")
    items = [...items].sort(
      (a, b) =>
        collator.compare(a.fragrance.brand.name, b.fragrance.brand.name) ||
        collator.compare(a.fragrance.name, b.fragrance.name),
    );
  if (query.sort === "rating")
    items = [...items].sort((a, b) => Number(b.rating ?? -1) - Number(a.rating ?? -1));

  const pageCount = Math.ceil(items.length / PAGE_SIZE);
  const pageItems = items.slice((query.page - 1) * PAGE_SIZE, query.page * PAGE_SIZE);
  const base = `/${profile.username}/collection`;
  const href = (next: Partial<typeof query>) => {
    const merged = { ...query, ...next };
    const search = new URLSearchParams();
    if (merged.q) search.set("q", merged.q);
    if (merged.family) search.set("family", merged.family);
    if (merged.year) search.set("year", merged.year);
    if (merged.sort !== "recent") search.set("sort", merged.sort);
    if (merged.page > 1) search.set("page", String(merged.page));
    const value = search.toString();
    return value ? `${base}?${value}` : base;
  };
  const filtered = Boolean(query.q || query.family || query.year);
  const control =
    "h-9 rounded-sm border border-line-strong bg-elevated px-3 text-sm text-fg hover:border-fg-faint focus:border-accent focus:outline-none";

  return (
    <Container className="flex flex-col gap-8 py-10">
      <div className="flex flex-col gap-4 border-b border-line pb-5 lg:flex-row lg:items-end lg:justify-between">
        <h2 className="section-title">
          {t("ownedCount", { count: entries.length })}
          {filtered ? (
            <span className="ml-2 font-normal tracking-normal text-fg-faint normal-case">
              · {t("shown", { count: items.length })}
            </span>
          ) : null}
        </h2>
        <form method="get" role="search" className="flex flex-wrap items-end gap-2">
          <label className="sr-only" htmlFor="collection-q">
            {t("searchLabel")}
          </label>
          <input
            id="collection-q"
            type="search"
            name="q"
            defaultValue={query.q}
            placeholder={t("searchPlaceholder")}
            className={`${control} w-44 sm:w-56`}
          />
          <label className="sr-only" htmlFor="collection-family">
            {t("family")}
          </label>
          <select
            id="collection-family"
            name="family"
            defaultValue={query.family ?? ""}
            className={control}
          >
            <option value="">{t("allFamilies")}</option>
            {[...families.entries()]
              .sort((a, b) => collator.compare(a[1], b[1]))
              .map(([slug, name]) => (
                <option key={slug} value={slug}>
                  {name}
                </option>
              ))}
          </select>
          <label className="sr-only" htmlFor="collection-sort">
            {t("sort")}
          </label>
          <select id="collection-sort" name="sort" defaultValue={query.sort} className={control}>
            {SORTS.map((sort) => (
              <option key={sort} value={sort}>
                {t(`sorts.${sort}`)}
              </option>
            ))}
          </select>
          {query.year ? <input type="hidden" name="year" value="current" /> : null}
          <button type="submit" className={buttonClasses("secondary", "h-9", "sm")}>
            {t("apply")}
          </button>
          {filtered ? (
            <Link href={base} className="self-center px-1 text-xs text-fg-faint hover:text-fg">
              {t("clear")}
            </Link>
          ) : null}
        </form>
      </div>

      {query.year ? (
        <p className="-mt-4 text-xs text-fg-faint">
          {t("yearFilter", { year: new Date().getUTCFullYear() })} ·{" "}
          <Link href={href({ year: undefined, page: 1 })} className="link-underline">
            {t("removeFilter")}
          </Link>
        </p>
      ) : null}

      {pageItems.length === 0 ? (
        <div className="flex flex-col items-start gap-5">
          <ProfileEmpty>
            {filtered ? t("noMatches") : isOwn ? t("emptyOwn") : t("empty")}
          </ProfileEmpty>
          {isOwn && !filtered ? (
            <Link href="/fragrances" className={buttonClasses("secondary")}>
              {t("browse")}
            </Link>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-col gap-10">
          <div className="grid grid-cols-3 gap-x-3 gap-y-7 sm:grid-cols-4 lg:grid-cols-6">
            {pageItems.map((entry) => (
              <FragranceCard
                key={entry.id}
                fragrance={entry.fragrance}
                meta={
                  <span className="flex flex-col gap-1 text-xs text-fg-faint">
                    {entry.rating !== null ? (
                      <RatingStars
                        rating={Number(entry.rating)}
                        label={td("ratingStar", { value: Number(entry.rating) })}
                      />
                    ) : null}
                    <span className="flex flex-wrap gap-x-2">
                      {entry.quantity > 1 ? (
                        <span className="font-semibold text-accent">×{entry.quantity}</span>
                      ) : null}
                      <time dateTime={entry.added_on}>
                        {format.dateTime(new Date(`${entry.added_on}T00:00:00Z`), {
                          dateStyle: "medium",
                          timeZone: "UTC",
                        })}
                      </time>
                      {entry.is_private ? (
                        <span className="text-accent">{td("private_badge")}</span>
                      ) : null}
                    </span>
                  </span>
                }
              />
            ))}
          </div>
          <Pagination
            page={query.page}
            pageCount={pageCount}
            hrefForPage={(page) => href({ page })}
          />
        </div>
      )}
    </Container>
  );
}
