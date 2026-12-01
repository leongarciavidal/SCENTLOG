import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { Container } from "@/components/ui/Container";
import { getCurrentUser } from "@/features/auth/session";
import { loadProfile } from "@/features/profiles/load";
import { ReviewCard } from "@/features/reviews/components/ReviewCard";
import { getLikedReviewIds, getUserReviews } from "@/features/reviews/queries";
import type { Locale } from "@/i18n/routing";

type Props = PageProps<"/[locale]/[username]/reviews">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, username } = await params;
  const profile = await loadProfile(username);
  if (!profile) return {};
  const t = await getTranslations({ locale: locale as Locale, namespace: "Reviews" });
  return { title: t("userReviewsTitle", { name: profile.display_name || profile.username }) };
}

export default async function UserReviewsPage({ params }: Props) {
  const { locale, username } = await params;
  setRequestLocale(locale as Locale);
  const profile = await loadProfile(username);
  if (!profile) notFound();

  const [t, viewer, reviews] = await Promise.all([
    getTranslations("Reviews"),
    getCurrentUser(),
    getUserReviews(profile.id),
  ]);
  const liked = await getLikedReviewIds(
    viewer?.id,
    reviews.map((r) => r.id),
  );
  const isOwn = viewer?.id === profile.id;

  return (
    <Container className="py-10">
      <div className="flex max-w-4xl flex-col gap-2">
        <h2 className="section-title border-b border-line pb-5">
          {t("userReviewsCount", { count: reviews.length })}
        </h2>
        {reviews.length === 0 ? (
          <p className="py-6 font-serif text-h3 text-fg-muted italic">
            {isOwn ? t("userReviewsEmptyOwn") : t("userReviewsEmpty")}
          </p>
        ) : (
          <div className="flex flex-col divide-y divide-line">
            {reviews.map((review) => (
              <ReviewCard
                key={review.id}
                review={review}
                liked={liked.has(review.id)}
                viewerId={viewer?.id ?? null}
                showFragrance
              />
            ))}
          </div>
        )}
      </div>
    </Container>
  );
}
