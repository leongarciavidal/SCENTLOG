import { getFormatter, getTranslations } from "next-intl/server";

import { DemoBadge } from "@/components/demo/DemoBadge";
import { FragranceArtwork } from "@/components/fragrance/FragranceArtwork";
import { Avatar } from "@/components/profile/Avatar";
import { Link } from "@/i18n/navigation";

import type { FeedEvent } from "../queries";

/** Several fragrances rated/added/worn in a row by one person, as one line and a strip. */
export async function FeedGroup({
  events,
  viewerId,
}: {
  events: FeedEvent[];
  viewerId: string | null;
}) {
  const [t, format] = await Promise.all([getTranslations("Feed.group"), getFormatter()]);
  const first = events[0];
  const actor = first.actor;
  const isSelf = viewerId !== null && first.actor_id === viewerId;
  const name = isSelf ? null : actor.display_name || actor.username;
  const kind =
    first.type === "diary_entry"
      ? first.entry?.status === "wishlist"
        ? "wishlist"
        : "owned"
      : (first.type as "rating" | "diary_log" | "favorite" | "fragrance_like");
  const fragrances = events.flatMap((e) =>
    e.fragrance
      ? [
          {
            id: e.id,
            f: e.fragrance,
            rating:
              e.type === "rating" && e.entry?.rating != null
                ? Number(e.entry.rating)
                : e.type === "diary_log" && e.log?.rating != null
                  ? Number(e.log.rating)
                  : null,
          },
        ]
      : [],
  );

  return (
    <li className="flex gap-4 py-5">
      <Link href={`/${actor.username}`} className="shrink-0">
        <Avatar url={actor.avatar_url} name={actor.display_name || actor.username} size="sm" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <p className="leading-relaxed text-fg-muted">
          <Link href={`/${actor.username}`} className="text-fg hover:text-fg-muted">
            {name ?? t("you")}
          </Link>{" "}
          {actor.is_demo && !isSelf ? <DemoBadge className="mr-1 align-middle" /> : null}
          {t(`${isSelf ? "self" : "other"}.${kind}`, { count: fragrances.length })}
        </p>
        <ul className="flex [scrollbar-width:none] gap-3 overflow-x-auto pb-1">
          {fragrances.slice(0, 8).map(({ id, f, rating }) => (
            <li key={id} className="w-16 shrink-0 sm:w-[4.5rem]">
              <Link href={`/fragrances/${f.slug}`} className="group flex flex-col gap-1.5">
                <FragranceArtwork
                  name={f.name}
                  brand={f.brand.name}
                  concentrationShort={f.concentration.toUpperCase()}
                  year={f.release_year}
                  imageUrl={f.image_url}
                  familySlug={f.family?.slug}
                  size="thumb"
                />
                <span className="line-clamp-2 text-[0.6875rem] leading-tight text-fg-muted group-hover:text-fg">
                  {f.name}
                </span>
                {rating !== null ? (
                  <span className="folio text-accent">
                    ★ {format.number(rating, { minimumFractionDigits: 1 })}
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
          {fragrances.length > 8 ? (
            <li className="folio flex w-16 shrink-0 items-center">+{fragrances.length - 8}</li>
          ) : null}
        </ul>
        <time dateTime={first.created_at} className="text-xs text-fg-faint">
          {format.relativeTime(new Date(first.created_at))}
        </time>
      </div>
    </li>
  );
}
