"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { Avatar } from "@/components/profile/Avatar";
import { Link } from "@/i18n/navigation";

import { photoUrl } from "../photos";
import type { CommunityPhoto } from "../queries";
import { PhotoLightbox } from "./PhotoLightbox";

/**
 * A fragrance's community gallery: real photos from its reviews, newest
 * first. Square thumbnails load lazily; the viewer shows the large file with
 * links to the author and to the review the photo belongs to.
 */
export function CommunityPhotos({
  photos,
  fragrance,
}: {
  photos: CommunityPhoto[];
  fragrance: string;
}) {
  const t = useTranslations("ReviewPhotos");
  const [index, setIndex] = useState<number | null>(null);
  const nameOf = (photo: CommunityPhoto) =>
    photo.author?.display_name || photo.author?.username || "";
  const items = photos.map((photo) => ({
    id: photo.id,
    src: photoUrl(photo.path),
    width: photo.width,
    height: photo.height,
    alt: t("communityAlt", { author: nameOf(photo), fragrance }),
  }));

  return (
    <>
      <ul className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 sm:gap-2 lg:grid-cols-6">
        {photos.map((photo, i) => (
          <li key={photo.id}>
            <button
              type="button"
              onClick={() => setIndex(i)}
              aria-label={t("openCommunity", { author: nameOf(photo) })}
              className="group/photo relative block aspect-square w-full overflow-hidden rounded-md bg-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photoUrl(photo.thumb_path)}
                alt={items[i].alt}
                width={photo.width}
                height={photo.height}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover transition-transform duration-500 ease-[var(--ease-glide)] group-hover/photo:scale-[1.04] motion-reduce:transition-none"
              />
              <span className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center gap-1.5 bg-gradient-to-t from-black/70 to-transparent px-2 pt-6 pb-1.5 text-left text-[0.6875rem] font-medium text-white opacity-0 transition-opacity duration-200 group-hover/photo:opacity-100 group-focus-visible/photo:opacity-100">
                <span className="truncate">@{photo.author?.username}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <PhotoLightbox
        photos={items}
        index={index}
        onIndexChange={setIndex}
        onClose={() => setIndex(null)}
        caption={(_, i) => {
          const photo = photos[i];
          return (
            <>
              <Link
                href={`/${photo.author?.username}`}
                className="flex min-w-0 items-center gap-2 font-semibold text-white hover:underline"
              >
                <Avatar url={photo.author?.avatar_url ?? null} name={nameOf(photo)} size="sm" />
                <span className="truncate">{nameOf(photo)}</span>
              </Link>
              <span aria-hidden="true" className="text-white/40">
                ·
              </span>
              <Link
                href={`/reviews/${photo.review_id}`}
                className="shrink-0 text-white/85 underline-offset-4 hover:underline"
              >
                {t("viewReview")}
              </Link>
            </>
          );
        }}
      />
    </>
  );
}
