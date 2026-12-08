"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { cn } from "@/lib/utils";

import { byPosition, photoUrl, type ReviewPhoto } from "../photos";
import { PhotoLightbox } from "./PhotoLightbox";

/**
 * The photos of one review, inside the review. One photo is shown large at
 * its own proportions; several form a tidy grid of square crops. Thumbnails
 * load lazily; the large file only loads in the viewer.
 */
export function ReviewPhotos({
  photos,
  author,
  fragrance,
}: {
  photos: ReviewPhoto[];
  author: string;
  fragrance: string;
}) {
  const t = useTranslations("ReviewPhotos");
  const [index, setIndex] = useState<number | null>(null);
  const sorted = byPosition(photos);
  if (sorted.length === 0) return null;
  const alt = (i: number) => t("alt", { author, fragrance, number: i + 1 });
  const single = sorted.length === 1;
  const items = sorted.map((photo, i) => ({
    id: photo.id,
    src: photoUrl(photo.path),
    width: photo.width,
    height: photo.height,
    alt: alt(i),
  }));

  return (
    <>
      <ul
        aria-label={t("listLabel", { count: sorted.length })}
        className={cn(
          "relative z-10 grid max-w-3xl gap-1.5 sm:gap-2",
          single
            ? "grid-cols-1"
            : sorted.length === 2
              ? "grid-cols-2"
              : sorted.length === 4
                ? "grid-cols-2 sm:grid-cols-4"
                : "grid-cols-3",
        )}
      >
        {sorted.map((photo, i) => (
          <li key={photo.id}>
            <button
              type="button"
              onClick={() => setIndex(i)}
              aria-label={t("open", { number: i + 1 })}
              className={cn(
                "group/photo relative overflow-hidden rounded-md bg-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                single ? "inline-block max-w-full align-top" : "block w-full",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photoUrl(single ? photo.path : photo.thumb_path)}
                alt={alt(i)}
                width={photo.width}
                height={photo.height}
                loading="lazy"
                decoding="async"
                className={cn(
                  "object-cover transition-transform duration-500 ease-[var(--ease-glide)] group-hover/photo:scale-[1.03] motion-reduce:transition-none",
                  single ? "h-auto max-h-[28rem] w-auto max-w-full" : "aspect-square h-full w-full",
                )}
              />
            </button>
          </li>
        ))}
      </ul>
      <PhotoLightbox
        photos={items}
        index={index}
        onIndexChange={setIndex}
        onClose={() => setIndex(null)}
      />
    </>
  );
}
