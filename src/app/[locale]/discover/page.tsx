import type { Metadata } from "next";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";

import { DemoBadge } from "@/components/demo/DemoBadge";
import { Avatar } from "@/components/profile/Avatar";
import { Container } from "@/components/ui/Container";
import { getCurrentUser } from "@/features/auth/session";
import { DiscoverSearch } from "@/features/discover/components/DiscoverSearch";
import { ExploreAtlas } from "@/features/discover/components/ExploreAtlas";
import { ForYou } from "@/features/discover/components/ForYou";
import { Shelf, type ShelfItem } from "@/features/discover/components/Shelf";
import {
  getDiscoverFacets,
  getDiscoverSignals,
  getRecommendations,
  type Signal,
} from "@/features/discover/queries";
import {
  getDemoHiddenGems,
  getDemoTopRated,
  getDiscoverProfiles,
  getFeaturedFragrances,
  getPopularFragrances,
  getRecentlyAdded,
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

/** A shelf needs at least this many fragrances to be worth a section. */
const MIN_SHELF = 3;

export default async function DiscoverPage({ params }: PageProps<"/[locale]/discover">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);

  // One parallel wave; the only dependants (recommendations and liked
  // reviews) are chained on the promises they need, not on the whole wave.
  const viewerP = getCurrentUser();
  const reviewsP = getRecentReviews(4);
  const [
    t,
    format,
    viewer,
    popularLogged,
    topRated,
    reviews,
    lists,
    demoGems,
    added,
    people,
    demoTopAll,
    featured,
    signals,
    facets,
    forYou,
    liked,
  ] = await Promise.all([
    getTranslations("Discover"),
    getFormatter(),
    viewerP,
    getPopularFragrances(10),
    getRanking({
      kind: "best",
      brand: null,
      family: null,
      concentration: null,
      gender: null,
      page: 1,
    }).then((r) => r.items.slice(0, 10).map((i) => i.fragrance)),
    reviewsP,
    getPopularLists(6),
    getDemoHiddenGems(5),
    getRecentlyAdded(10),
    getDiscoverProfiles(8),
    getDemoTopRated(10),
    getFeaturedFragrances(10),
    getDiscoverSignals(10),
    getDiscoverFacets(),
    viewerP.then((user) => getRecommendations(user?.id, 10)),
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
  // Early on, few fragrances are in diaries: fill "most logged" from the catalogue.
  const popular =
    popularLogged.length < 4 && featured.status === "ok" ? featured.data.items : popularLogged;
  const reviewItems = reviews.status === "ok" ? reviews.data : [];
  const realGems = signals.gems.length >= MIN_SHELF;

  const withMeta = (rows: Signal[], meta: (row: Signal) => string): ShelfItem[] =>
    rows.map((row) => ({
      fragrance: row.fragrance,
      meta: <span className="text-fg-muted tabular-nums">{meta(row)}</span>,
    }));

  // Community sections that only appear once there is enough authentic
  // activity; until then they are named in a short note instead.
  const pulse = [
    {
      key: "reviewed",
      title: t("reviewed"),
      hint: t("reviewedHint"),
      items: withMeta(signals.reviewed, (row) => t("meta.reviewed", { count: row.n })),
    },
    {
      key: "rising",
      title: t("rising"),
      hint: t("risingHint"),
      items: withMeta(signals.rising, (row) =>
        t("meta.rising", { count: row.n, prev: row.prev ?? 0 }),
      ),
    },
    {
      key: "collected",
      title: t("collected"),
      hint: t("collectedHint"),
      items: withMeta(signals.collected, (row) => t("meta.collected", { count: row.n })),
    },
  ];
  const waiting = [
    ...(signals.week.length < MIN_SHELF ? [t("week")] : []),
    ...pulse.filter((p) => p.items.length < MIN_SHELF).map((p) => p.title),
    ...(signals.brands.length < 2 ? [t("risingBrands")] : []),
    ...(!realGems ? [t("gems")] : []),
  ];

  return (
    <>
      <section className="border-b border-line">
        <Container className="grid gap-10 py-12 sm:py-16 lg:grid-cols-12 lg:items-end">
          <div className="flex flex-col gap-5 lg:col-span-6">
            <p className="eyebrow text-accent">{t("eyebrow")}</p>
            <h1 className="max-w-xl text-display text-balance">{t("title")}</h1>
            <p className="max-w-lg text-body text-fg-muted">{t("lead")}</p>
          </div>
          <div className="lg:col-span-6">
            <DiscoverSearch />
          </div>
        </Container>
      </section>

      <Section title={t("forYou.title")} hint={viewer ? t("forYou.hint") : undefined}>
        <ForYou data={forYou} />
      </Section>

      {signals.week.length >= MIN_SHELF ? (
        <Section title={t("week")} hint={t("weekHint")}>
          <Shelf
            label={t("week")}
            lead
            items={withMeta(signals.week, (row) => t("meta.week", { count: row.n }))}
          />
        </Section>
      ) : (
        <Section
          title={t("popular")}
          hint={t("popularHint")}
          href="/fragrances"
          viewAll={t("viewAll")}
        >
          <Shelf label={t("popular")} lead items={popular.map((fragrance) => ({ fragrance }))} />
        </Section>
      )}

      {facets ? (
        <Section title={t("explore.title")} hint={t("explore.hint")}>
          <ExploreAtlas facets={facets} />
        </Section>
      ) : null}

      {demoTop.length > 0 ? (
        <Section title={t("demoTopRated")} hint={t("demoTopRatedHint")} demo>
          <Shelf label={t("demoTopRated")} items={demoTop.map((fragrance) => ({ fragrance }))} />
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
            <Shelf label={t("topRated")} items={topRated.map((fragrance) => ({ fragrance }))} />
          )}
        </Section>
      )}

      {pulse
        .filter((p) => p.items.length >= MIN_SHELF)
        .map((p) => (
          <Section key={p.key} title={p.title} hint={p.hint}>
            <Shelf label={p.title} items={p.items} />
          </Section>
        ))}

      {signals.brands.length >= 2 ? (
        <Section title={t("risingBrands")} hint={t("risingBrandsHint")}>
          <ol className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-4">
            {signals.brands.map((brand, index) => (
              <li key={brand.slug} className="border-t border-line">
                <Link
                  href={`/brands/${brand.slug}`}
                  className="group flex items-baseline gap-4 py-4"
                >
                  <span className="folio w-5">{String(index + 1).padStart(2, "0")}</span>
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="truncate text-h3 text-fg group-hover:text-accent">
                      {brand.name}
                    </span>
                    <span className="folio">
                      {t("meta.rising", { count: brand.n, prev: brand.prev })}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </Section>
      ) : null}

      {realGems ? (
        <Section title={t("gems")} hint={t("gemsHint")}>
          <Shelf
            label={t("gems")}
            items={signals.gems.map((row) => ({ fragrance: row.fragrance }))}
          />
        </Section>
      ) : demoGems.length > 0 ? (
        <Section title={t("gems")} hint={t("gemsDemoHint")} demo>
          <Shelf label={t("gems")} items={demoGems.map((fragrance) => ({ fragrance }))} />
        </Section>
      ) : null}

      {added.length > 0 ? (
        <Section
          title={t("added")}
          hint={t("addedHint")}
          href="/fragrances?sort=added"
          viewAll={t("viewAll")}
        >
          <Shelf
            label={t("added")}
            items={added.map((fragrance) => ({
              fragrance,
              meta: (
                <span className="text-fg-muted">
                  {t("meta.added", {
                    date: format.dateTime(new Date(fragrance.created_at), {
                      day: "numeric",
                      month: "short",
                    }),
                  })}
                </span>
              ),
            }))}
          />
        </Section>
      ) : null}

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
              <li key={person.id} className="flex gap-3 border-t border-line pt-4">
                <Avatar
                  url={person.avatar_url}
                  name={person.display_name || person.username}
                  size="sm"
                />
                <div className="flex min-w-0 flex-col gap-1.5">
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
                </div>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      {waiting.length > 0 ? (
        <section>
          <Container className="py-10 sm:py-12">
            <div className="flex flex-col gap-2 border-t border-rule pt-6 sm:max-w-3xl">
              <p className="eyebrow">{t("waitingTitle")}</p>
              <p className="text-sm leading-relaxed text-fg-muted">
                {t("waitingBody", { sections: waiting.join(" · ") })}
              </p>
            </div>
          </Container>
        </section>
      ) : null}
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
      <Container className="py-10 sm:py-14">
        <div className="mb-7 flex items-end justify-between gap-6 border-b border-rule pb-4">
          <div className="flex flex-col gap-2">
            <h2 className="flex flex-wrap items-baseline gap-x-3 text-h2">
              {title}
              {demo ? <DemoBadge className="text-xs" /> : null}
            </h2>
            {hint ? <p className="max-w-2xl text-xs text-fg-faint">{hint}</p> : null}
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
