import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { FragranceCard } from "@/components/fragrance/FragranceCard";
import { Container } from "@/components/ui/Container";
import { getCurrentUser } from "@/features/auth/session";
import { ListCard } from "@/features/lists/components/ListCard";
import { getLikedLists } from "@/features/lists/queries";
import { getLikedFragrances } from "@/features/logs/queries";
import { ProfileEmpty, ProfileSection } from "@/features/profiles/components/ProfileSection";
import { loadProfile } from "@/features/profiles/load";
import { ReviewCard } from "@/features/reviews/components/ReviewCard";
import { getLikedReviewIds, getLikedReviews } from "@/features/reviews/queries";
import type { Locale } from "@/i18n/routing";

type Props = PageProps<"/[locale]/[username]/likes">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, username } = await params;
  const profile = await loadProfile(username);
  if (!profile) return {};
  const t = await getTranslations({ locale: locale as Locale, namespace: "Likes" });
  return { title: t("metaTitle", { name: profile.display_name || profile.username }) };
}

export default async function LikesPage({ params }: Props) {
  const { locale, username } = await params;
  setRequestLocale(locale as Locale);
  const profile = await loadProfile(username);
  if (!profile) notFound();

  const [t, viewer, fragrances, reviews, lists] = await Promise.all([
    getTranslations("Likes"),
    getCurrentUser(),
    getLikedFragrances(profile.id),
    getLikedReviews(profile.id),
    getLikedLists(profile.id),
  ]);
  const viewerLiked = await getLikedReviewIds(
    viewer?.id,
    reviews.map((r) => r.id),
  );
  const nothing = fragrances.length + reviews.length + lists.length === 0;

  return (
    <Container className="flex flex-col gap-12 py-10">
      {nothing ? <ProfileEmpty>{t("empty")}</ProfileEmpty> : null}
      {fragrances.length > 0 ? (
        <ProfileSection id="liked-fragrances" title={t("fragrances", { count: fragrances.length })}>
          <div className="grid grid-cols-3 gap-x-3 gap-y-7 sm:grid-cols-4 lg:grid-cols-6">
            {fragrances.map((like) => (
              <FragranceCard key={like.fragrance.id} fragrance={like.fragrance} />
            ))}
          </div>
        </ProfileSection>
      ) : null}
      {reviews.length > 0 ? (
        <ProfileSection id="liked-reviews" title={t("reviews", { count: reviews.length })}>
          <div className="-mt-5 flex max-w-3xl flex-col divide-y divide-line">
            {reviews.map((review) => (
              <ReviewCard
                key={review.id}
                review={review}
                liked={viewerLiked.has(review.id)}
                viewerId={viewer?.id ?? null}
                showFragrance
              />
            ))}
          </div>
        </ProfileSection>
      ) : null}
      {lists.length > 0 ? (
        <ProfileSection id="liked-lists" title={t("lists", { count: lists.length })}>
          <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {lists.map((list) => (
              <ListCard key={list.id} list={list} />
            ))}
          </div>
        </ProfileSection>
      ) : null}
    </Container>
  );
}
