import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { FragranceArtwork } from "@/components/fragrance/FragranceArtwork";
import { PosterCard } from "@/components/fragrance/PosterCard";
import { buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { RatingStars } from "@/components/ui/RatingStars";
import { getCurrentUser } from "@/features/auth/session";
import { getRecentEntries } from "@/features/diary/queries";
import { ListCard } from "@/features/lists/components/ListCard";
import { getUserLists } from "@/features/lists/queries";
import { LogItem } from "@/features/logs/components/LogItem";
import { getUserLogs, getUserTags } from "@/features/logs/queries";
import { ProfileEmpty, ProfileSection } from "@/features/profiles/components/ProfileSection";
import { loadProfile } from "@/features/profiles/load";
import { TasteProfile } from "@/features/profiles/components/TasteProfile";
import { getProfileFavorites, getProfileTaste } from "@/features/profiles/queries";
import { ReviewCard } from "@/features/reviews/components/ReviewCard";
import { getLikedReviewIds, getUserReviews } from "@/features/reviews/queries";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { alternatesFor, openGraphFor } from "@/lib/seo";

type Props = PageProps<"/[locale]/[username]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, username } = await params;
  const profile = await loadProfile(username);
  if (!profile) return {};
  const name = profile.display_name || profile.username;
  return {
    title: `${name} (@${profile.username})`,
    alternates: alternatesFor(locale, `/${profile.username}`),
    openGraph: openGraphFor(locale, {
      title: `${name} (@${profile.username})`,
      description: profile.bio ?? undefined,
      image: profile.avatar_url,
    }),
    description: profile.bio ?? undefined,
    // Demo accounts are examples, not people: keep them out of search engines.
    robots: profile.is_demo ? { index: false, follow: true } : undefined,
  };
}

export default async function ProfileOverviewPage({ params }: Props) {
  const { locale, username } = await params;
  setRequestLocale(locale as Locale);
  const profile = await loadProfile(username);
  if (!profile) notFound();

  const viewerP = getCurrentUser();
  // The overview shows two of each; the most appreciated reviews first.
  const reviewsP = getUserReviews(profile.id, 2, "best");
  const [t, td, tl, viewer, favorites, recent, reviews, lists, logs, tags, likedReviewIds, taste] =
    await Promise.all([
      getTranslations("Profile"),
      getTranslations("Diary"),
      getTranslations("Lists"),
      viewerP,
      getProfileFavorites(profile.id),
      getRecentEntries(profile.id, 4),
      reviewsP,
      getUserLists(profile.id, 3),
      getUserLogs(profile.id, { page: 1 }),
      getUserTags(profile.id),
      // Chained on its two inputs only, so it does not wait for the whole wave.
      Promise.all([viewerP, reviewsP]).then(([user, items]) =>
        getLikedReviewIds(
          user?.id,
          items.slice(0, 2).map((r) => r.id),
        ),
      ),
      getProfileTaste(profile.id),
    ]);
  const bestReviews = reviews.some((r) => r.like_count > 0);
  const isOwn = viewer?.id === profile.id;
  const base = `/${profile.username}`;
  const today = new Date().toISOString().slice(0, 10);

  return (
    <Container className="grid gap-7 py-4 sm:gap-12 sm:py-10 lg:grid-cols-12 lg:gap-14">
      {/* ------------------------------------------------------------ Main */}
      <div className="flex flex-col gap-7 sm:gap-12 lg:col-span-8">
        <ProfileSection
          id="top-four"
          title={t("topFour")}
          href={isOwn ? "/settings/favorites" : undefined}
          linkLabel={isOwn ? t("editTopFour") : undefined}
        >
          <ol className="grid grid-cols-4 gap-2 sm:gap-4">
            {[1, 2, 3, 4].map((position) => {
              const fragrance = favorites.find((f) => f.position === position)?.fragrance;
              return (
                <li key={position}>
                  {fragrance ? (
                    <Link href={`/fragrances/${fragrance.slug}`} className="group block">
                      <span className="sr-only">
                        {fragrance.brand.name} {fragrance.name}
                      </span>
                      <FragranceArtwork
                        name={fragrance.name}
                        brand={fragrance.brand.name}
                        concentrationShort={fragrance.concentration.toUpperCase()}
                        year={fragrance.release_year}
                        imageUrl={fragrance.image_url}
                        familySlug={fragrance.family?.slug}
                        size="compact"
                      />
                    </Link>
                  ) : isOwn ? (
                    <Link
                      href="/settings/favorites"
                      className="flex aspect-[4/5] flex-col items-center justify-center gap-1 rounded-md border border-dashed border-line-strong bg-surface/40 text-fg-faint hover:border-accent hover:text-accent sm:gap-2"
                    >
                      <span className="text-h3 leading-none sm:text-h2">+</span>
                      <span className="text-[0.5rem] font-semibold tracking-[0.08em] uppercase sm:text-meta sm:tracking-[0.08em]">
                        {t("addFavorite")}
                      </span>
                    </Link>
                  ) : (
                    <div className="flex aspect-[4/5] items-end rounded-md border border-dashed border-line-strong bg-surface/40 p-2 sm:p-3">
                      <span className="text-base text-fg-faint sm:text-h3">{position}</span>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
          {favorites.length === 0 && !isOwn ? (
            <p className="text-sm text-fg-faint">{t("topFourEmpty")}</p>
          ) : null}
        </ProfileSection>

        <ProfileSection
          id="recent"
          title={t("recent")}
          href={recent.length > 0 ? `${base}/collection` : undefined}
          linkLabel={t("viewCollection")}
        >
          {recent.length === 0 ? (
            <div className="flex flex-col items-start gap-5">
              <ProfileEmpty>{isOwn ? t("diaryEmptyOwn") : t("diaryEmpty")}</ProfileEmpty>
              {isOwn ? (
                <Link href="/fragrances" className={buttonClasses("secondary")}>
                  {t("browseCatalogue")}
                </Link>
              ) : null}
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-2 sm:gap-4">
              {recent.map((entry) => (
                <PosterCard
                  key={entry.id}
                  fragrance={entry.fragrance}
                  meta={
                    entry.rating !== null ? (
                      <RatingStars
                        rating={Number(entry.rating)}
                        label={td("ratingStar", { value: Number(entry.rating) })}
                        className="origin-left scale-75 sm:scale-100"
                      />
                    ) : undefined
                  }
                />
              ))}
            </div>
          )}
        </ProfileSection>

        {lists.length > 0 || isOwn ? (
          <ProfileSection
            id="profile-lists"
            title={t("listsTitle")}
            href={lists.length > 0 ? `${base}/lists` : undefined}
            linkLabel={t("viewAllLists")}
          >
            {lists.length === 0 ? (
              <div className="flex flex-col items-start gap-5">
                <p className="max-w-lg text-sm leading-relaxed text-fg-muted">
                  {tl("profileListsEmptyOwn")}
                </p>
                <Link href="/lists/new" className={buttonClasses("secondary", undefined, "sm")}>
                  + {tl("newShort")}
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3">
                {lists.slice(0, 3).map((list, index) => (
                  <ListCard
                    key={list.id}
                    list={list}
                    showAuthor={false}
                    className={index === 2 ? "max-sm:hidden" : undefined}
                  />
                ))}
              </div>
            )}
          </ProfileSection>
        ) : null}

        {reviews.length > 0 ? (
          <ProfileSection
            id="recent-reviews"
            title={bestReviews ? t("bestReviewsTitle") : t("reviewsTitle")}
            href={`${base}/reviews`}
            linkLabel={t("viewAllReviews")}
          >
            <div className="-mt-5 flex flex-col divide-y divide-line">
              {reviews.slice(0, 2).map((review) => (
                <ReviewCard
                  key={review.id}
                  review={review}
                  liked={likedReviewIds.has(review.id)}
                  viewerId={viewer?.id ?? null}
                  showFragrance
                />
              ))}
            </div>
          </ProfileSection>
        ) : null}
      </div>

      {/* --------------------------------------------------------- Sidebar */}
      <aside className="flex flex-col gap-12 lg:col-span-4">
        {taste ? (
          <TasteSection
            taste={taste}
            title={t("tasteTitle")}
            name={isOwn ? null : profile.display_name || profile.username}
          />
        ) : null}

        <ProfileSection
          id="recent-diary"
          title={t("diaryTitle")}
          href={logs.total > 0 ? `${base}/diary` : undefined}
          linkLabel={t("viewDiary")}
        >
          {logs.items.length === 0 ? (
            <p className="text-sm text-fg-faint">{isOwn ? t("logsEmptyOwn") : t("logsEmpty")}</p>
          ) : (
            <ul className="-my-3 flex flex-col divide-y divide-line">
              {logs.items.slice(0, 5).map((log) => (
                <LogItem
                  key={log.id}
                  log={log}
                  username={profile.username}
                  isOwn={isOwn}
                  today={today}
                  compact
                />
              ))}
            </ul>
          )}
        </ProfileSection>

        {tags.length > 0 ? (
          <ProfileSection
            id="profile-tags"
            title={t("tagsTitle")}
            href={`${base}/tags`}
            linkLabel={t("viewAllTags")}
          >
            <ul className="flex flex-wrap gap-2">
              {tags.slice(0, 12).map(({ tag, count }) => (
                <li key={tag}>
                  <Link
                    href={`${base}/tags/${encodeURIComponent(tag)}`}
                    className="inline-flex h-8 items-center gap-2 rounded-sm bg-elevated px-3 text-xs font-semibold tracking-[0.08em] text-fg-muted uppercase hover:text-accent"
                  >
                    #{tag}
                    <span className="font-normal text-fg-faint tabular-nums">{count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </ProfileSection>
        ) : null}
      </aside>
    </Container>
  );
}

/** Renders nothing when the diary is too thin to say anything about taste. */
async function TasteSection({
  taste,
  title,
  name,
}: {
  taste: NonNullable<Awaited<ReturnType<typeof getProfileTaste>>>;
  title: string;
  name: string | null;
}) {
  const body = await TasteProfile({ taste, name });
  if (!body) return null;
  return (
    <ProfileSection id="taste" title={title}>
      {body}
    </ProfileSection>
  );
}
