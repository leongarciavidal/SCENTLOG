"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

export type LightboxPhoto = {
  id: string;
  /** Large version, shown in the viewer. */
  src: string;
  width: number;
  height: number;
  alt: string;
};

/**
 * Full-screen photo viewer on a native <dialog> (focus trap, Escape). Arrow
 * keys, the side buttons or a horizontal swipe move between photos; the
 * neighbours are preloaded so moving feels instant.
 */
export function PhotoLightbox({
  photos,
  index,
  onIndexChange,
  onClose,
  caption,
}: {
  photos: LightboxPhoto[];
  index: number | null;
  onIndexChange: (index: number) => void;
  onClose: () => void;
  caption?: (photo: LightboxPhoto, index: number) => ReactNode;
}) {
  const t = useTranslations("ReviewPhotos");
  const ref = useRef<HTMLDialogElement>(null);
  const touchX = useRef<number | null>(null);
  const [loaded, setLoaded] = useState<string | null>(null);
  const open = index !== null;
  const photo = index === null ? null : photos[index];
  const count = photos.length;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const go = useCallback(
    (step: number) => {
      if (index === null || count < 2) return;
      onIndexChange((index + step + count) % count);
    },
    [index, count, onIndexChange],
  );

  // Preload the previous and next photos.
  useEffect(() => {
    if (index === null || count < 2) return;
    for (const step of [-1, 1]) {
      const image = new Image();
      image.src = photos[(index + step + count) % count].src;
    }
  }, [index, count, photos]);

  return (
    <dialog
      ref={ref}
      aria-label={t("viewer")}
      onClose={onClose}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") go(1);
        if (event.key === "ArrowLeft") go(-1);
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) ref.current?.close();
      }}
      onTouchStart={(event) => (touchX.current = event.touches[0].clientX)}
      onTouchEnd={(event) => {
        if (touchX.current === null) return;
        const dx = event.changedTouches[0].clientX - touchX.current;
        touchX.current = null;
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
      }}
      className="lightbox m-0 h-dvh max-h-none w-screen max-w-none bg-transparent p-0 text-white"
    >
      {photo ? (
        <div
          className="flex h-full w-full flex-col items-center justify-center gap-3 px-3 py-14 sm:px-16"
          onClick={(event) => {
            if (event.target === event.currentTarget) ref.current?.close();
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={photo.id}
            src={photo.src}
            alt={photo.alt}
            width={photo.width}
            height={photo.height}
            decoding="async"
            onLoad={() => setLoaded(photo.id)}
            className={cn(
              "max-h-[calc(100dvh-9rem)] w-auto max-w-full rounded-md object-contain shadow-2xl transition-opacity duration-300",
              loaded === photo.id ? "opacity-100" : "opacity-0",
            )}
          />
          {caption ? (
            <div className="flex max-w-full items-center gap-3 text-sm text-white/85">
              {caption(photo, index!)}
            </div>
          ) : null}
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => ref.current?.close()}
        aria-label={t("close")}
        autoFocus
        className="absolute top-3 right-3 grid size-10 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white"
      >
        <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
          <path
            d="M6 6l12 12M18 6L6 18"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </button>
      {count > 1 && index !== null ? (
        <>
          <p className="absolute top-5 left-4 text-xs font-medium text-white/70 tabular-nums">
            {t("counter", { current: index + 1, total: count })}
          </p>
          {[-1, 1].map((step) => (
            <button
              key={step}
              type="button"
              onClick={() => go(step)}
              aria-label={step < 0 ? t("previous") : t("next")}
              className={cn(
                "absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white backdrop-blur hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white",
                step < 0 ? "left-2 sm:left-4" : "right-2 sm:right-4",
              )}
            >
              <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
                <path
                  d={step < 0 ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          ))}
        </>
      ) : null}
    </dialog>
  );
}
