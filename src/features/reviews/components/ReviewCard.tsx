import { getFormatter, getTranslations } from "next-intl/server";

import { DemoBadge } from "@/components/demo/DemoBadge";
import { Avatar } from "@/components/profile/Avatar";
import { RatingStars } from "@/components/ui/RatingStars";
import { getCurrentProfile } from "@/features/auth/session";
import { FragranceArtwork } from "@/components/fragrance/FragranceArtwork";
import { Link } from "@/i18n/navigation";
import { ReviewText } from "@/features/translations/components/ReviewText";
import { ViewerReviewLike, ViewerReviewOwnerControls } from "@/features/viewer/FragranceViewer";
import { cn } from "@/lib/utils";

import { deleteReview } from "../actions";
import type { ReviewCardData } from "../queries";
import { REVIEW_DIMENSIONS } from "../schemas";
import { DeleteButton } from "./DeleteButton";
import { LikeButton } from "./LikeButton";
import { ReviewPhotos } from "./ReviewPhotos";

/** One review: author, rating, text, optional dimensions, likes and comments. */
export async function ReviewCard({
  review,
  liked,
  viewerId,
  showFragrance = false,
  full = false,
  viewerOnClient = false,
}: {
  review: ReviewCardData;
  liked: boolean;
  viewerId: string | null;
  showFragrance?: boolean;
  full?: boolean;
  /**
   * On cached pages the server does not know the visitor: the like, edit and
   * delete controls are then drawn in the browser (FragranceViewerProvider).
   */
  viewerOnClient?: boolean;
}) {
  const [t, tr, format] = await Promise.all([
    getTranslations("Reviews"),
    getTranslations("Fragrance"),
    getFormatter(),
  ]);
  const isOwn = viewerId === review.user_id;
  // Admins can remove any review (moderation); only the author can edit it.
  const canDelete =
    !viewerOnClient && (isOwn || Boolean(viewerId && (await getCurrentProfile())?.is_admin));
  const name = review.author.display_name || review.author.username;
  const rating =
    review.entry?.rating === null || review.entry?.rating === undefined
      ? null
      : Number(review.entry.rating);
  const dimensions = REVIEW_DIMENSIONS.filter((key) => review[key] !== null);
  const edited =
    new Date(review.updated_at).getTime() - new Date(review.created_at).getTime() > 60_000;

  return (
    <article className="group relative flex flex-col gap-5 py-8">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link href={`/${review.author.username}`} className="relative z-10 flex items-center gap-3">
          <Avatar url={review.author.avatar_url} name={name} size="sm" />
          <span className="text-sm font-semibold text-fg">{name}</span>
        </Link>
        {review.author.is_demo ? <DemoBadge /> : null}
        {rating !== null ? (
          <RatingStars
            rating={rating}
            label={tr("ratingLabel", {
              rating: format.number(rating, { minimumFractionDigits: 1 }),
            })}
          />
        ) : null}
        <time dateTime={review.created_at} className="folio">
          {format.dateTime(new Date(review.created_at), { dateStyle: "medium" })}
          {edited ? ` · ${t("edited")}` : null}
        </time>
      </header>

      {showFragrance ? (
        <div className="flex items-center gap-4">
          <Link
            href={`/fragrances/${review.fragrance.slug}`}
            className="group relative z-10 w-14 shrink-0 sm:w-16"
            aria-hidden="true"
            tabIndex={-1}
          >
            <FragranceArtwork
              name={review.fragrance.name}
              brand={review.fragrance.brand.name}
              concentrationShort={review.fragrance.concentration.toUpperCase()}
              year={review.fragrance.release_year}
              imageUrl={review.fragrance.image_url}
              familySlug={review.fragrance.family?.slug}
              className="[&_span]:hidden"
            />
          </Link>
          <h3 className="flex flex-col gap-1">
            <span className="eyebrow">{review.fragrance.brand.name}</span>
            <Link
              href={`/fragrances/${review.fragrance.slug}`}
              className="relative z-10 text-h2 hover:text-accent"
            >
              {review.fragrance.name}
            </Link>
          </h3>
        </div>
      ) : null}

      <ReviewText
        reviewId={review.id}
        body={review.body}
        language={review.language}
        translations={review.translations}
        className={cn(
          "max-w-3xl text-body leading-[1.7] whitespace-pre-line text-fg",
          !full && "line-clamp-6",
        )}
      />

      <ReviewPhotos
        photos={review.photos ?? []}
        author={name}
        fragrance={`${review.fragrance.brand.name} ${review.fragrance.name}`}
      />

      {review.seasons.length + review.times.length > 0 ? (
        <p className="flex flex-wrap items-center gap-2">
          <span className="eyebrow text-fg-faint">{t("wearsIt")}</span>
          {[
            ...review.seasons.map((s) => t(`seasons.${s as "spring"}`)),
            ...review.times.map((s) => t(`times.${s as "day"}`)),
          ].map((label) => (
            <span
              key={label}
              className="rounded-full bg-elevated px-2.5 py-0.5 text-xs text-fg-muted"
            >
              {label}
            </span>
          ))}
        </p>
      ) : null}

      {dimensions.length > 0 ? (
        <dl className="flex flex-wrap gap-x-6 gap-y-3">
          {dimensions.map((key) => (
            <div key={key} className="flex items-center gap-2">
              <dt className="eyebrow text-fg-faint">{t(`dimensions.${key}`)}</dt>
              <dd className="flex gap-0.5">
                <span className="sr-only">{review[key]}/5</span>
                {[1, 2, 3, 4, 5].map((i) => (
                  <span
                    key={i}
                    aria-hidden="true"
                    className={cn(
                      "h-1 w-3.5 rounded-full",
                      i <= (review[key] ?? 0) ? "bg-accent" : "bg-line-strong",
                    )}
                  />
                ))}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      <footer className="flex flex-wrap items-center gap-x-6 gap-y-2">
        {viewerOnClient ? (
          <ViewerReviewLike
            reviewId={review.id}
            authorId={review.user_id}
            count={review.like_count}
          />
        ) : (
          <LikeButton
            reviewId={review.id}
            liked={liked}
            count={review.like_count}
            mode={!viewerId ? "signin" : isOwn ? "readonly" : "interactive"}
          />
        )}
        <Link href={`/reviews/${review.id}`} className="folio relative z-10 hover:text-fg">
          {full
            ? t("comments", { count: review.comment_count })
            : `${t("comments", { count: review.comment_count })} · ${t("readMore")}`}
        </Link>
        {viewerOnClient ? (
          <ViewerReviewOwnerControls reviewId={review.id} authorId={review.user_id} />
        ) : null}
        {isOwn && !viewerOnClient ? (
          <Link
            href={`/fragrances/${review.fragrance.slug}#review`}
            className="folio relative z-10 hover:text-fg"
          >
            {t("editLink")}
          </Link>
        ) : null}
        {canDelete ? (
          <DeleteButton
            label={t("delete")}
            confirm={t("deleteConfirm")}
            action={deleteReview.bind(null, review.id)}
          />
        ) : null}
      </footer>
    </article>
  );
}
