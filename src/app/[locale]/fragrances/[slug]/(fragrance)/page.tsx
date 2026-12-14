import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";

import { FragranceArtwork } from "@/components/fragrance/FragranceArtwork";
import { FragranceGrid } from "@/components/fragrance/FragranceGrid";
import { JsonLd } from "@/components/seo/JsonLd";
import { Container } from "@/components/ui/Container";
import { buttonClasses } from "@/components/ui/Button";
import { getCurrentProfile, getCurrentUser } from "@/features/auth/session";
import { DiaryPanel } from "@/features/diary/components/DiaryPanel";
import { getMyDiaryEntry } from "@/features/diary/queries";
import { FragranceLikeButton } from "@/features/logs/components/FragranceLikeButton";
import { LogForm } from "@/features/logs/components/LogForm";
import { getFragranceLikeCount, getMyLogsFor, isFragranceLiked } from "@/features/logs/queries";
import type { Accord, GENDERS, SEGMENTS } from "@/features/fragrances/search-params";
import { LayeringCard } from "@/features/layering/components/LayeringCard";
import { getLayeringsWithFragrance } from "@/features/layering/queries";
import { AddToListMenu } from "@/features/lists/components/AddToListMenu";
import { compareHref } from "@/features/compare/params";
import { getMyListsFor } from "@/features/lists/queries";
import { CommunityRating } from "@/features/ratings/components/CommunityRating";
import { displayRating } from "@/features/ratings/display";
import { getDemoRatingDistribution } from "@/features/ratings/queries";
import { RatingWidget } from "@/features/ratings/components/RatingWidget";
import { ReviewCard } from "@/features/reviews/components/ReviewCard";
import { CommunityPhotos } from "@/features/reviews/components/CommunityPhotos";
import { ReviewEditor } from "@/features/reviews/components/ReviewEditor";
import { ReviewInsights } from "@/features/reviews/components/ReviewInsights";
import {
  getFragrancePhotos,
  getFragranceReviews,
  getLikedReviewIdsForFragrance,
  getMyReview,
  getReviewInsights,
} from "@/features/reviews/queries";
import { FragranceImageAdmin } from "@/features/fragrances/components/FragranceImageAdmin";
import { NotesPyramid } from "@/features/fragrances/components/NotesPyramid";
import {
  getFragranceBySlug,
  getMoreFromBrand,
  getRelatedEditions,
} from "@/features/fragrances/queries";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { siteUrl } from "@/lib/env";
import { alternatesFor, openGraphFor } from "@/lib/seo";
import { localized } from "@/lib/localized";

type Props = PageProps<"/[locale]/fragrances/[slug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const fragrance = await getFragranceBySlug(slug);
  if (!fragrance) return {};
  const tc = await getTranslations({
    locale: locale as Locale,
    namespace: "Fragrance.concentration",
  });
  const title = `${fragrance.name} ${tc(fragrance.concentration)} — ${fragrance.brand.name}`;
  const description = localized(fragrance, "description", locale) ?? undefined;
  return {
    title,
    description,
    alternates: alternatesFor(locale, `/fragrances/${slug}`),
    openGraph: openGraphFor(locale, { title, description, image: fragrance.image_url }),
  };
}

export default async function FragrancePage({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale as Locale);

  // Everything is loaded in two parallel waves (the database is a network
  // round trip away): the fragrance + the signed-in user, then the rest.
  const [fragrance, user] = await Promise.all([getFragranceBySlug(slug), getCurrentUser()]);
  if (!fragrance) notFound();
  const uid = user?.id ?? null;
  // What visitors see: real and demo ratings together. `rating` (real only)
  // stays the one for structured data.
  const shown = displayRating(fragrance);

  const [
    t,
    tc,
    tr,
    td,
    tReviews,
    tl,
    tRatings,
    tBrands,
    format,
    editions,
    profile,
    reviews,
    brandFragrances,
    diaryEntry,
    myReview,
    likedIds,
    myLists,
    liked,
    likeCount,
    myLogs,
    layerings,
    tLayering,
    communityPhotos,
    tPhotos,
    demoDist,
    insights,
    tCompare,
  ] = await Promise.all([
    getTranslations("FragrancePage"),
    getTranslations("Fragrance.concentration"),
    getTranslations("Fragrance"),
    getTranslations("Diary"),
    getTranslations("Reviews"),
    getTranslations("Logs"),
    getTranslations("Ratings"),
    getTranslations("Brands"),
    getFormatter(),
    getRelatedEditions(fragrance),
    uid ? getCurrentProfile() : null,
    getFragranceReviews(fragrance.id),
    // A few extra so editions can be left out below without a second query.
    getMoreFromBrand(fragrance.brand_id, [fragrance.id], 12),
    uid ? getMyDiaryEntry(uid, fragrance.id) : null,
    uid ? getMyReview(uid, fragrance.id) : null,
    getLikedReviewIdsForFragrance(uid, fragrance.id),
    uid ? getMyListsFor(uid, fragrance.id) : [],
    isFragranceLiked(uid, fragrance.id),
    getFragranceLikeCount(fragrance.id),
    uid ? getMyLogsFor(uid, fragrance.id) : { total: 0, last: null },
    getLayeringsWithFragrance(fragrance.id, 3),
    getTranslations("Layering"),
    getFragrancePhotos(fragrance.id, 12),
    getTranslations("ReviewPhotos"),
    shown && shown.demoCount > 0 ? getDemoRatingDistribution(fragrance.id) : null,
    getReviewInsights(fragrance.id),
    getTranslations("Compare"),
  ]);
  const editionIds = new Set(editions.map((e) => e.id));
  const moreFromBrand = brandFragrances.filter((f) => !editionIds.has(f.id)).slice(0, 4);
  const today = new Date().toISOString().slice(0, 10);
  const description = localized(fragrance, "description", locale);
  const rating = fragrance.rating_avg === null ? null : Number(fragrance.rating_avg);
  const shownDist = demoDist
    ? fragrance.rating_dist.map((n, i) => n + demoDist[i])
    : fragrance.rating_dist;
  const perfumers = fragrance.perfumers.map((p) => p.perfumer).filter(Boolean);

  const pageUrl = `${siteUrl}/${locale}/fragrances/${fragrance.slug}`;
  const brandUrl = `${siteUrl}/${locale}/brands/${fragrance.brand.slug}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Product",
        name: `${fragrance.name} ${tc(fragrance.concentration)}`,
        url: pageUrl,
        category: "Fragrance",
        brand: { "@type": "Brand", name: fragrance.brand.name, url: brandUrl },
        ...(description ? { description } : {}),
        ...(fragrance.image_url ? { image: [fragrance.image_url] } : {}),
        ...(fragrance.release_year ? { releaseDate: String(fragrance.release_year) } : {}),
        // Only real community ratings (the aggregates exclude demo and test
        // accounts), never an invented score.
        ...(rating !== null && fragrance.rating_count > 0
          ? {
              aggregateRating: {
                "@type": "AggregateRating",
                ratingValue: rating,
                ratingCount: fragrance.rating_count,
                bestRating: 5,
                worstRating: 0.5,
              },
            }
          : {}),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: tBrands("title"),
            item: `${siteUrl}/${locale}/brands`,
          },
          { "@type": "ListItem", position: 2, name: fragrance.brand.name, item: brandUrl },
          { "@type": "ListItem", position: 3, name: fragrance.name, item: pageUrl },
        ],
      },
    ],
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <section className="border-b border-line">
        <Container className="grid gap-10 py-8 sm:py-12 lg:grid-cols-12 lg:gap-16">
          {/* ---------------------------------------------------------- Visual */}
          <div className="mx-auto flex w-full max-w-[18rem] flex-col gap-3 sm:max-w-sm lg:sticky lg:top-24 lg:col-span-5 lg:max-w-none lg:self-start">
            <FragranceArtwork
              name={fragrance.name}
              brand={fragrance.brand.name}
              concentrationShort={fragrance.concentration.toUpperCase()}
              year={fragrance.release_year}
              imageUrl={fragrance.image_url}
              familySlug={fragrance.family?.slug}
              size="large"
              priority
              morph={`fragrance-${fragrance.slug}`}
            />
            {fragrance.image_url && fragrance.image_credit ? (
              <p className="folio">{t("imageCredit", { credit: fragrance.image_credit })}</p>
            ) : null}
            {profile?.is_admin ? (
              <FragranceImageAdmin
                fragranceId={fragrance.id}
                slug={fragrance.slug}
                imageUrl={fragrance.image_url}
                credit={fragrance.image_credit}
              />
            ) : null}
          </div>

          {/* --------------------------------------------------------- Details */}
          <div className="flex flex-col gap-10 lg:col-span-7">
            <header className="flex flex-col gap-3 border-b border-line pb-8">
              <Link
                href={`/brands/${fragrance.brand.slug}`}
                className="eyebrow relative z-10 self-start transition-colors hover:text-fg"
              >
                {fragrance.brand.name}
              </Link>
              <h1 className="text-[clamp(2.25rem,4.4vw,3.5rem)] leading-[1.05] font-semibold tracking-[-0.035em] text-balance">
                {fragrance.name}
              </h1>
              <p className="text-[1.0625rem] text-fg-muted">
                {tc(fragrance.concentration)}
                {fragrance.release_year ? ` · ${fragrance.release_year}` : null}
              </p>
            </header>

            <section
              aria-labelledby="community-rating-title"
              className="flex flex-col gap-6 border-b border-rule pb-8"
            >
              <CommunityRating
                average={shown?.average ?? null}
                count={shown?.count ?? 0}
                distribution={shownDist}
                demoCount={shown?.demoCount ?? 0}
              />
              <div className="flex flex-wrap items-end justify-between gap-4 border-t border-line pt-5">
                {profile ? (
                  <RatingWidget
                    fragranceId={fragrance.id}
                    initial={
                      diaryEntry?.rating === null || !diaryEntry ? null : Number(diaryEntry.rating)
                    }
                  />
                ) : (
                  <Link
                    href={`/login?next=${encodeURIComponent(`/${locale}/fragrances/${fragrance.slug}`)}`}
                    className="link-underline text-sm text-fg-muted"
                  >
                    {tRatings("signInToRate")}
                  </Link>
                )}
                <span className="folio">{t("inDiaries", { count: fragrance.diary_count })}</span>
              </div>
            </section>

            <div className="flex flex-wrap items-center gap-3">
              {profile ? (
                <>
                  <FragranceLikeButton fragranceId={fragrance.id} liked={liked} count={likeCount} />
                  <AddToListMenu fragranceId={fragrance.id} lists={myLists} />
                </>
              ) : likeCount > 0 ? (
                <span className="text-xs text-fg-faint">
                  {tl("likeCount", { count: likeCount })}
                </span>
              ) : null}
              <Link
                href={compareHref([fragrance.slug])}
                title={tCompare("compareThisHint")}
                className={buttonClasses("secondary", undefined, "sm")}
              >
                {tCompare("compareThis")}
              </Link>
            </div>

            {description ? (
              <p className="max-w-2xl text-h3 leading-snug text-fg">{description}</p>
            ) : null}

            <dl className="grid grid-cols-2 gap-x-6 sm:grid-cols-3">
              {fragrance.family ? (
                <Fact label={t("family")}>
                  <Link
                    href={`/fragrances?family=${fragrance.family.slug}`}
                    className="link-underline"
                  >
                    {localized(fragrance.family, "name", locale)}
                  </Link>
                </Fact>
              ) : null}
              {perfumers.length > 0 ? (
                <Fact label={t("perfumers")}>
                  <span className="flex flex-col gap-1">
                    {perfumers.map((perfumer) => (
                      <Link
                        key={perfumer.slug}
                        href={`/perfumers/${perfumer.slug}`}
                        className="link-underline self-start"
                      >
                        {perfumer.name}
                      </Link>
                    ))}
                  </span>
                </Fact>
              ) : null}
              {fragrance.release_year ? (
                <Fact label={t("released")}>{fragrance.release_year}</Fact>
              ) : null}
              {fragrance.gender ? (
                <Fact label={t("gender")}>
                  <Link href={`/fragrances?gender=${fragrance.gender}`} className="link-underline">
                    {tr(`genders.${fragrance.gender as Gender}`)}
                  </Link>
                </Fact>
              ) : null}
              {fragrance.line?.tier === "private" ? (
                <Fact label={t("category")}>
                  <Link href="/fragrances?segment=luxury" className="link-underline">
                    {tr("segments.luxury")}
                  </Link>
                </Fact>
              ) : fragrance.brand.segment ? (
                <Fact label={t("category")}>
                  <Link
                    href={`/fragrances?segment=${fragrance.brand.segment}`}
                    className="link-underline"
                  >
                    {tr(`segments.${fragrance.brand.segment as Segment}`)}
                  </Link>
                </Fact>
              ) : null}
              {fragrance.line ? (
                <Fact label={t("line")}>
                  <Link
                    href={`/brands/${fragrance.brand.slug}?collection=${fragrance.line.slug}#catalogue`}
                    className="link-underline"
                  >
                    {fragrance.line.tier === "private"
                      ? t("privateLine", { line: fragrance.line.name })
                      : fragrance.line.name}
                  </Link>
                </Fact>
              ) : null}
              {fragrance.sizes_ml.length > 0 ? (
                <Fact label={t("sizes")}>
                  {t("sizesValue", { sizes: fragrance.sizes_ml.join(" · ") })}
                  {fragrance.discontinued ? ` · ${t("discontinued")}` : null}
                </Fact>
              ) : null}
            </dl>

            {fragrance.accords.length > 0 ? (
              <section aria-labelledby="accords-title" className="flex flex-col gap-4">
                <h2 id="accords-title" className="section-title rule-title">
                  {t("accords")}
                </h2>
                <ul className="flex flex-wrap gap-2">
                  {fragrance.accords.map((accord) => (
                    <li key={accord}>
                      <Link
                        href={`/fragrances?accord=${accord}`}
                        className="press inline-flex h-8 items-center rounded-full border border-line-strong px-3.5 text-secondary font-medium text-fg-muted hover:-translate-y-px hover:border-accent hover:text-fg"
                      >
                        {tr(`accords.${accord as Accord}`)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section aria-labelledby="notes-title" className="flex flex-col gap-5">
              <h2 id="notes-title" className="section-title rule-title">
                {t("notes")}
              </h2>
              <NotesPyramid notes={fragrance.notes} />
            </section>

            <div className="folio flex flex-col gap-1">
              <p>
                {/* Only official sources checked against this exact fragrance are shown. */}
                {fragrance.source_status === "verified" &&
                fragrance.source_url &&
                fragrance.source_kind !== "third_party"
                  ? t.rich("sourceVerified", {
                      source: () => (
                        <a
                          href={fragrance.source_url ?? undefined}
                          rel="noopener noreferrer nofollow"
                          target="_blank"
                          className="link-underline"
                        >
                          {new URL(fragrance.source_url ?? "").hostname.replace(/^www\./, "")}
                        </a>
                      ),
                      date: fragrance.verified_on
                        ? format.dateTime(new Date(`${fragrance.verified_on}T00:00:00Z`), {
                            dateStyle: "medium",
                            timeZone: "UTC",
                          })
                        : "—",
                    })
                  : t("sourceEditorial")}
              </p>
              {fragrance.confidence ? (
                <p>
                  {t("confidence", {
                    level: t(
                      `confidenceLevels.${fragrance.confidence as "high" | "medium" | "low"}`,
                    ),
                  })}
                </p>
              ) : null}
            </div>

            {/* -------------------------------------------------------- Diary */}
            {profile ? (
              <div className="flex flex-col gap-6">
                <DiaryPanel fragranceId={fragrance.id} entry={diaryEntry} today={today} />
                <LogForm fragranceId={fragrance.id} today={today} />
                {myLogs.total > 0 ? (
                  <p className="folio">
                    {tl("yourLogs", { count: myLogs.total })} ·{" "}
                    <Link
                      href={`/${profile.username}/diary?fragrance=${fragrance.slug}`}
                      className="link-underline"
                    >
                      {tl("viewHistory")}
                    </Link>
                  </p>
                ) : null}
              </div>
            ) : (
              <div className="flex flex-col items-start gap-4 border-y border-rule py-6">
                <h2 className="text-h2">{td("title")}</h2>
                <p className="text-fg-muted">{td("signInPrompt")}</p>
                <div className="flex flex-wrap gap-3">
                  <Link
                    href={`/login?next=${encodeURIComponent(`/${locale}/fragrances/${fragrance.slug}`)}`}
                    className={buttonClasses("primary")}
                  >
                    {td("signIn")}
                  </Link>
                  <Link href="/signup" className={buttonClasses("secondary")}>
                    {td("join")}
                  </Link>
                </div>
              </div>
            )}
          </div>
        </Container>
      </section>

      {/* -------------------------------------------------------- Editions */}
      {editions.length > 0 ? (
        <Section title={t("editions")}>
          <FragranceGrid items={editions} />
        </Section>
      ) : null}

      {/* ------------------------------------------------- Community photos */}
      {communityPhotos.total > 0 ? (
        <Section
          title={tPhotos("communityTitle")}
          aside={
            communityPhotos.total > communityPhotos.photos.length ? (
              <Link
                href={`/fragrances/${fragrance.slug}/photos`}
                className="folio link-underline hover:text-fg"
              >
                {tPhotos("seeAll", { count: communityPhotos.total })}
              </Link>
            ) : (
              <span className="folio">
                {tPhotos("photoCount", { count: communityPhotos.total })}
              </span>
            )
          }
        >
          <CommunityPhotos
            photos={communityPhotos.photos}
            fragrance={`${fragrance.brand.name} ${fragrance.name}`}
          />
        </Section>
      ) : null}

      {/* ---------------------------------------------------------- Reviews */}
      <Section title={t("reviews")}>
        <div className="flex flex-col gap-10">
          {insights ? (
            <ReviewInsights insights={insights} ratingCount={fragrance.rating_count} />
          ) : null}
          {profile ? (
            <ReviewEditor
              fragranceId={fragrance.id}
              existing={myReview}
              rating={diaryEntry?.rating == null ? null : Number(diaryEntry.rating)}
            />
          ) : (
            <p className="text-sm text-fg-muted">
              <Link
                href={`/login?next=${encodeURIComponent(`/${locale}/fragrances/${fragrance.slug}`)}`}
                className="link-underline text-fg"
              >
                {tReviews("signInPrompt")}
              </Link>
            </p>
          )}
          {reviews.length === 0 ? (
            <p className="max-w-lg text-h3 text-fg-muted">{t("reviewsEmpty")}</p>
          ) : (
            <div className="flex flex-col divide-y divide-line">
              {reviews.map((review) => (
                <ReviewCard
                  key={review.id}
                  review={review}
                  liked={likedIds.has(review.id)}
                  viewerId={profile?.id ?? null}
                />
              ))}
            </div>
          )}
        </div>
      </Section>

      {/* --------------------------------------------------------- Layering */}
      {layerings.length > 0 || profile ? (
        <Section
          title={tLayering("withThis")}
          aside={
            <Link
              href={
                profile
                  ? `/layering/new?with=${fragrance.id}`
                  : `/login?next=${encodeURIComponent(`/${locale}/layering/new?with=${fragrance.id}`)}`
              }
              className="link-underline text-sm text-fg-muted"
            >
              + {tLayering("createWithThis")}
            </Link>
          }
        >
          {layerings.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {layerings.map((layering) => (
                <LayeringCard key={layering.id} layering={layering} />
              ))}
            </div>
          ) : (
            <p className="max-w-lg text-fg-muted">{tLayering("intro")}</p>
          )}
        </Section>
      ) : null}

      {/* ---------------------------------------------------- More from brand */}
      {moreFromBrand.length > 0 ? (
        <Section
          title={t("moreFrom", { brand: fragrance.brand.name })}
          aside={
            <Link
              href={`/brands/${fragrance.brand.slug}`}
              className="link-underline text-sm text-fg-muted"
            >
              {t("viewBrand", { brand: fragrance.brand.name })}
            </Link>
          }
        >
          <FragranceGrid items={moreFromBrand} morph={false} />
        </Section>
      ) : null}
    </>
  );
}

type Gender = (typeof GENDERS)[number];
type Segment = (typeof SEGMENTS)[number];

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 border-t border-line py-4">
      <dt className="eyebrow">{label}</dt>
      <dd className="text-body leading-snug font-medium text-fg">{children}</dd>
    </div>
  );
}

function Section({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section>
      <Container className="py-12 sm:py-16">
        <div className="rule-title mb-8 items-end">
          <h2 className="text-h2">{title}</h2>
          {aside}
        </div>
        {children}
      </Container>
    </section>
  );
}
