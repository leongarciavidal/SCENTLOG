import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { DemoBadge } from "@/components/demo/DemoBadge";
import { FragranceGrid } from "@/components/fragrance/FragranceGrid";
import { Container } from "@/components/ui/Container";
import { getCurrentUser } from "@/features/auth/session";
import {
  getBrandsWithCounts,
  getDemoHiddenGems,
  getDemoTopRated,
  getDiscoverProfiles,
  getFeaturedFragrances,
  getPopularFragrances,
  getRecentReleases,
} from "@/features/fragrances/queries";
import { ListCard } from "@/features/lists/components/ListCard";
import { getPopularLists } from "@/features/lists/queries";
import { ReviewCard } from "@/features/reviews/components/ReviewCard";
import { getLikedReviewIds, getRecentReviews } from "@/features/reviews/queries";
import { getRanking } from "@/features/ratings/queries";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { alternatesFor } from "@/lib/seo";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/discover">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "Discover" });
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: alternatesFor(locale, "/discover"),
  };
}

export default async function DiscoverPage({ params }: PageProps<"/[locale]/discover">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);

  // Every section loads in one parallel wave. The fallbacks (demo top rated,
  // catalogue favourites) are fetched alongside instead of after the sections
  // they stand in for: a cheap extra query beats an extra network round trip.
  const viewerP = getCurrentUser();
  const reviewsP = getRecentReviews(4);
  const [
    t,
    viewer,
    popularLogged,
    topRated,
    reviews,
    lists,
    brands,
    gems,
    recent,
    people,
    demoTopAll,
    featured,
    liked,
  ] = await Promise.all([
    getTranslations("Discover"),
    viewerP,
    getPopularFragrances(8),
    getRanking({
      kind: "best",
      brand: null,
      family: null,
      concentration: null,
      gender: null,
      page: 1,
    }).then((r) => r.items.slice(0, 8).map((i) => i.fragrance)),
    reviewsP,
    getPopularLists(6),
    getBrandsWithCounts(),
    getDemoHiddenGems(5),
    getRecentReleases(5),
    getDiscoverProfiles(8),
    getDemoTopRated(10),
    getFeaturedFragrances(8),
    Promise.all([viewerP, reviewsP]).then(([user, recentReviews]) =>
      getLikedReviewIds(
        user?.id,
        recentReviews.status === "ok" ? recentReviews.data.map((r) => r.id) : [],
      ),
    ),
  ]);
  // Real ratings first. While the community has rated too little, show what
  // the demo accounts rate highest instead (with a small "demo" mark).
  const demoTop = topRated.length >= 4 ? [] : demoTopAll;
  // Early on, few fragrances are in diaries: fill "popular" from the catalogue.
  const popular =
    popularLogged.length < 4 && featured.status === "ok" ? featured.data.items : popularLogged;
  const reviewItems = reviews.status === "ok" ? reviews.data : [];
  const topBrands = [...brands].sort((a, b) => b.count - a.count).slice(0, 12);

  return (
    <>
      <section className="border-b border-line">
        <Container className="flex flex-col gap-5 py-10 sm:py-12">
          <p className="eyebrow text-accent">{t("eyebrow")}</p>
          <h1 className="max-w-3xl text-display text-balance">{t("title")}</h1>
        </Container>
      </section>

      <Section
        title={t("popular")}
        hint={t("popularHint")}
        href="/fragrances"
        viewAll={t("viewAll")}
      >
        <FragranceGrid items={popular} />
      </Section>

      {demoTop.length > 0 ? (
        <Section title={t("demoTopRated")} demo>
          <FragranceGrid items={demoTop} morph={false} />
        </Section>
      ) : (
        <Section
          title={t("topRated")}
          hint={t("topRatedHint")}
          href="/rankings"
          viewAll={t("viewAll")}
        >
          {topRated.length === 0 ? (
            <Empty>{t("noRated")}</Empty>
          ) : (
            <FragranceGrid items={topRated} morph={false} />
          )}
        </Section>
      )}

      <Section title={t("lists")} href="/lists" viewAll={t("viewAll")}>
        {lists.length === 0 ? (
          <Empty>{t("noLists")}</Empty>
        ) : (
          <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {lists.map((list) => (
              <ListCard key={list.id} list={list} />
            ))}
          </div>
        )}
      </Section>

      <Section title={t("reviews")}>
        {reviewItems.length === 0 ? (
          <Empty>{t("noReviews")}</Empty>
        ) : (
          <div className="grid gap-x-12 lg:grid-cols-2">
            {reviewItems.map((review) => (
              <div key={review.id} className="border-t border-line">
                <ReviewCard
                  review={review}
                  liked={liked.has(review.id)}
                  viewerId={viewer?.id ?? null}
                  showFragrance
                />
              </div>
            ))}
          </div>
        )}
      </Section>

      {people.length > 0 ? (
        <Section title={t("people")} hint={t("peopleHint")}>
          <ul className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
            {people.map((person) => (
              <li key={person.id} className="flex flex-col gap-1.5 border-t border-line pt-4">
                <p className="flex flex-wrap items-center gap-x-2">
                  <Link
                    href={`/${person.username}`}
                    className="font-semibold text-fg hover:text-accent"
                  >
                    {person.display_name || person.username}
                  </Link>
                  {person.is_demo ? <DemoBadge /> : null}
                </p>
                {person.bio ? (
                  <p className="line-clamp-2 text-sm text-fg-muted">{person.bio}</p>
                ) : null}
                <p className="folio">
                  {t("personStats", {
                    reviews: person.reviews,
                    lists: person.lists,
                    collection: person.collection,
                  })}
                </p>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      {gems.length > 0 ? (
        <Section title={t("gems")} hint={t("gemsHint")} demo>
          <FragranceGrid items={gems} morph={false} />
        </Section>
      ) : null}

      {recent.length > 0 ? (
        <Section
          title={t("recent")}
          hint={t("recentHint")}
          href="/fragrances?sort=newest"
          viewAll={t("viewAll")}
        >
          <FragranceGrid items={recent} morph={false} />
        </Section>
      ) : null}

      <Section title={t("houses")} href="/brands" viewAll={t("viewAll")}>
        <ul className="flex flex-wrap gap-x-8 gap-y-4">
          {topBrands.map((brand) => (
            <li key={brand.slug}>
              <Link href={`/brands/${brand.slug}`} className="text-h2 text-fg-muted hover:text-fg">
                {brand.name}
              </Link>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}

function Section({
  title,
  hint,
  href,
  viewAll,
  demo = false,
  children,
}: {
  title: string;
  hint?: string;
  href?: string;
  viewAll?: string;
  /** Everything in the section comes from demo accounts: label the heading. */
  demo?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="border-b border-line last:border-b-0">
      <Container className="py-10 sm:py-12">
        <div className="mb-6 flex items-end justify-between gap-6 border-b border-rule pb-4">
          <div className="flex flex-col gap-2">
            <h2 className="flex flex-wrap items-baseline gap-x-3 text-h2">
              {title}
              {demo ? <DemoBadge className="text-xs" /> : null}
            </h2>
            {hint ? <p className="text-xs text-fg-faint">{hint}</p> : null}
          </div>
          {href && viewAll ? (
            <Link href={href} className="link-underline shrink-0 text-sm text-fg-muted">
              {viewAll}
            </Link>
          ) : null}
        </div>
        {children}
      </Container>
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-h3 text-fg-muted">{children}</p>;
}
