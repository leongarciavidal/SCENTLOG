import { DemoBadge } from "@/components/demo/DemoBadge";
import { getFormatter, getTranslations } from "next-intl/server";

import { FragranceArtwork } from "@/components/fragrance/FragranceArtwork";
import { Avatar } from "@/components/profile/Avatar";
import { RatingStars } from "@/components/ui/RatingStars";
import { ReviewText } from "@/features/translations/components/ReviewText";
import { Link } from "@/i18n/navigation";

import type { FeedEvent } from "../queries";

const linkClass = "font-serif text-lg text-fg hover:text-accent";

/**
 * One line of activity: "<avatar> Léa added Shalimar to their collection
 * ★★★★ · 2 h", with the fragrance artwork on the right when there is one.
 */
export async function FeedItem({
  event,
  viewerId,
  showAvatar = true,
}: {
  event: FeedEvent;
  viewerId: string | null;
  showAvatar?: boolean;
}) {
  const [t, tr, format] = await Promise.all([
    getTranslations("Feed"),
    getTranslations("Fragrance"),
    getFormatter(),
  ]);
  // Own activity uses second-person phrasing ("You reviewed…", "Tú reseñaste…").
  const isSelf = viewerId !== null && event.actor_id === viewerId;
  const actorName = isSelf ? t("you") : event.actor.display_name || event.actor.username;
  const fragrance = event.fragrance;
  const fragranceLink = (chunks: React.ReactNode) =>
    fragrance ? (
      <Link href={`/fragrances/${fragrance.slug}`} className={linkClass}>
        {chunks}
      </Link>
    ) : (
      chunks
    );
  const fragranceValues = fragrance
    ? { fragrance: `${fragrance.brand.name} ${fragrance.name}`, f: fragranceLink }
    : null;
  const key = (name: string) => (isSelf ? `self.${name}` : name);

  let sentence: React.ReactNode = null;
  let rating: number | null = null;
  switch (event.type) {
    case "diary_entry":
      // Review-only entries ("tested") are not part of the collection.
      if (event.entry && fragranceValues && ["owned", "wishlist"].includes(event.entry.status)) {
        sentence = t.rich(key(`diary.${event.entry.status}`) as "diary.owned", fragranceValues);
        rating = event.entry.rating === null ? null : Number(event.entry.rating);
      }
      break;
    case "rating":
      if (event.entry && fragranceValues && event.entry.rating !== null) {
        sentence = t.rich(key("rating") as "rating", fragranceValues);
        rating = Number(event.entry.rating);
      }
      break;
    case "review":
      if (fragranceValues) sentence = t.rich(key("review") as "review", fragranceValues);
      break;
    case "diary_log":
      if (fragranceValues) {
        sentence = t.rich(key("log") as "log", fragranceValues);
        rating = event.log?.rating === null || !event.log ? null : Number(event.log.rating);
      }
      break;
    case "fragrance_like":
      if (fragranceValues)
        sentence = t.rich(key("fragranceLike") as "fragranceLike", fragranceValues);
      break;
    case "favorite":
      if (fragranceValues) sentence = t.rich(key("favorite") as "favorite", fragranceValues);
      break;
    case "review_like":
      if (fragranceValues && event.target && event.review) {
        const target = event.target;
        const review = event.review;
        sentence = t.rich(key("reviewLike") as "reviewLike", {
          ...fragranceValues,
          user: target.display_name || target.username,
          r: (chunks: React.ReactNode) => (
            <Link href={`/reviews/${review.id}`} className={linkClass}>
              {chunks}
            </Link>
          ),
        });
      }
      break;
    case "follow":
    case "list":
    case "list_like": {
      if (event.type === "follow" && event.target) {
        const target = event.target;
        sentence = t.rich(key("follow") as "follow", {
          user: target.display_name || target.username,
          u: (chunks: React.ReactNode) => (
            <Link href={`/${target.username}`} className={linkClass}>
              {chunks}
            </Link>
          ),
        });
      } else if (event.list) {
        const list = event.list;
        sentence = t.rich(key(event.type === "list" ? "list" : "listLike") as "list", {
          title: list.title,
          l: (chunks: React.ReactNode) => (
            <Link href={`/lists/${list.id}`} className={linkClass}>
              {chunks}
            </Link>
          ),
        });
      }
      break;
    }
  }
  if (!sentence) return null;

  return (
    <li className="flex gap-4 py-5">
      {showAvatar ? (
        <Link href={`/${event.actor.username}`} className="shrink-0">
          <Avatar
            url={event.actor.avatar_url}
            name={event.actor.display_name || event.actor.username}
            size="sm"
          />
        </Link>
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="leading-relaxed text-fg-muted">
          <Link href={`/${event.actor.username}`} className="text-fg hover:text-fg-muted">
            {actorName}
          </Link>{" "}
          {event.actor.is_demo && !isSelf ? <DemoBadge className="mr-1 align-middle" /> : null}
          {sentence}
        </p>
        {rating !== null ? (
          <RatingStars
            rating={rating}
            label={tr("ratingLabel", {
              rating: format.number(rating, { minimumFractionDigits: 1 }),
            })}
          />
        ) : null}
        {event.type === "review" && event.review ? (
          <Link
            href={`/reviews/${event.review.id}`}
            className="line-clamp-3 border-l border-line-strong pl-4 font-serif text-lg leading-snug text-fg/80 italic hover:text-fg"
          >
            <ReviewText
              reviewId={event.review.id}
              body={event.review.body}
              language={event.review.language}
              translations={event.review.translations}
              inline
            />
          </Link>
        ) : null}
        {event.type === "diary_log" && event.log?.note ? (
          <p className="line-clamp-2 text-sm text-fg-muted">{event.log.note}</p>
        ) : null}
        <time dateTime={event.created_at} className="text-xs text-fg-faint">
          {format.relativeTime(new Date(event.created_at))}
        </time>
      </div>
      {fragrance ? (
        <Link
          href={`/fragrances/${fragrance.slug}`}
          className="group w-12 shrink-0 sm:w-14"
          aria-hidden="true"
          tabIndex={-1}
        >
          <FragranceArtwork
            name={fragrance.name}
            brand={fragrance.brand.name}
            concentrationShort={fragrance.concentration.toUpperCase()}
            year={fragrance.release_year}
            imageUrl={fragrance.image_url}
            familySlug={fragrance.family?.slug}
            className="[&_span]:hidden"
          />
        </Link>
      ) : null}
    </li>
  );
}
