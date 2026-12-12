import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";

import { FragranceCard } from "@/components/fragrance/FragranceCard";
import { buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Pagination } from "@/components/ui/Pagination";
import { RatingStars } from "@/components/ui/RatingStars";
import { getCurrentUser } from "@/features/auth/session";
import { ProfileEmpty } from "@/features/profiles/components/ProfileSection";
import { loadProfile } from "@/features/profiles/load";
import { ratingFormatter } from "@/features/ratings/components/CommunityRating";
import { RatingHistogram } from "@/features/ratings/components/RatingHistogram";
import {
  USER_RATING_SORTS,
  getUserRatingSummary,
  getUserRatings,
  type UserRatingSort,
} from "@/features/ratings/queries";
import { isValidRating } from "@/features/ratings/scale";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";

type Props = PageProps<"/[locale]/[username]/ratings">;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, username } = await params;
  const profile = await loadProfile(username);
  if (!profile) return {};
  const t = await getTranslations({ locale: locale as Locale, namespace: "ProfileRatings" });
  return { title: t("metaTitle", { name: profile.display_name || profile.username }) };
}

export default async function ProfileRatingsPage({ params, searchParams }: Props) {
  const { locale, username } = await params;
  setRequestLocale(locale as Locale);
  const profile = await loadProfile(username);
  if (!profile) notFound();

  const sp = await searchParams;
  const sortParam = first(sp.sort);
  const sort: UserRatingSort = (USER_RATING_SORTS as readonly string[]).includes(sortParam ?? "")
    ? (sortParam as UserRatingSort)
    : "recent";
  const ratingNum = Number(first(sp.rating));
  const rating = Number.isFinite(ratingNum) && isValidRating(ratingNum) ? ratingNum : null;
  const page = Math.max(1, Math.min(500, Number.parseInt(first(sp.page) ?? "1", 10) || 1));

  const [t, tr, format, viewer, summary, list] = await Promise.all([
    getTranslations("ProfileRatings"),
    getTranslations("Ratings"),
    getFormatter(),
    getCurrentUser(),
    getUserRatingSummary(profile.id),
    getUserRatings(profile.id, { sort, rating, page }),
  ]);
  const isOwn = viewer?.id === profile.id;
  const fmt = ratingFormatter(format);
  const base = `/${profile.username}/ratings`;
  const href = (next: { sort?: UserRatingSort; rating?: number | null; page?: number }) => {
    const q = new URLSearchParams();
    const s = next.sort ?? sort;
    const r = next.rating === undefined ? rating : next.rating;
    if (s !== "recent") q.set("sort", s);
    if (r !== null) q.set("rating", String(r));
    if (next.page && next.page > 1) q.set("page", String(next.page));
    const qs = q.toString();
    return `${base}${qs ? `?${qs}` : ""}`;
  };

  if (summary.count === 0) {
    return (
      <Container className="flex flex-col items-start gap-5 py-10">
        <ProfileEmpty>{isOwn ? t("emptyOwn") : t("empty")}</ProfileEmpty>
        {isOwn ? (
          <Link href="/fragrances" className={buttonClasses("secondary")}>
            {t("browse")}
          </Link>
        ) : null}
      </Container>
    );
  }

  return (
    <Container className="flex flex-col gap-8 py-10">
      <section
        aria-label={t("summary")}
        className="grid gap-6 border-b border-rule pb-8 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] sm:gap-10"
      >
        <dl className="grid grid-cols-2 gap-4 self-start">
          <div className="flex flex-col gap-1">
            <dt className="eyebrow">{t("rated")}</dt>
            <dd className="text-h1 font-semibold tabular-nums">{format.number(summary.count)}</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="eyebrow">{t("average")}</dt>
            <dd className="flex flex-col gap-1.5">
              <span className="text-h1 font-semibold tabular-nums">
                {summary.average === null ? "—" : fmt(summary.average)}
              </span>
              {summary.average !== null ? (
                <RatingStars
                  rating={summary.average}
                  label={tr("averageLabel", { rating: fmt(summary.average) })}
                />
              ) : null}
            </dd>
          </div>
        </dl>
        <RatingHistogram
          distribution={summary.distribution}
          count={summary.count}
          hrefFor={(value) => `/${locale}${href({ rating: value, page: 1 })}`}
        />
      </section>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="section-title">
          {rating !== null
            ? t("filtered", { count: list.total, rating: format.number(rating) })
            : t("count", { count: list.total })}
          {rating !== null ? (
            <Link
              href={href({ rating: null, page: 1 })}
              className="ml-3 text-xs font-normal tracking-normal text-fg-faint normal-case hover:text-fg"
            >
              {t("clearFilter")}
            </Link>
          ) : null}
        </h2>
        <nav
          aria-label={t("sortLabel")}
          className="flex flex-wrap gap-x-3 gap-y-1 text-xs whitespace-nowrap sm:gap-4"
        >
          {USER_RATING_SORTS.map((s) => (
            <Link
              key={s}
              href={href({ sort: s, page: 1 })}
              aria-current={s === sort ? "page" : undefined}
              className={cn(
                "font-semibold tracking-[0.08em] uppercase",
                s === sort ? "text-fg" : "text-fg-faint hover:text-fg",
              )}
            >
              {t(`sort.${s}`)}
            </Link>
          ))}
        </nav>
      </div>

      <div className="grid grid-cols-3 gap-x-3 gap-y-7 sm:grid-cols-4 lg:grid-cols-6">
        {list.items.map((entry) => {
          const value = Number(entry.rating);
          return (
            <FragranceCard
              key={entry.id}
              fragrance={entry.fragrance}
              meta={
                <span className="flex flex-col gap-1 text-xs text-fg-faint">
                  <RatingStars
                    rating={value}
                    label={t("theirRating", { rating: format.number(value) })}
                  />
                  {entry.rated_at ? (
                    <time dateTime={entry.rated_at}>
                      {format.dateTime(new Date(entry.rated_at), { dateStyle: "medium" })}
                    </time>
                  ) : null}
                  {entry.is_private ? <span className="text-accent">{t("private")}</span> : null}
                </span>
              }
            />
          );
        })}
      </div>

      <Pagination page={page} pageCount={list.pageCount} hrefForPage={(p) => href({ page: p })} />
    </Container>
  );
}
