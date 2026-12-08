"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useImperativeHandle, useRef, useState, type Ref } from "react";

import { cn } from "@/lib/utils";

import { deleteReviewPhoto, setReviewPhotoOrder, uploadReviewPhoto } from "../photo-actions";
import {
  MAX_PHOTOS,
  PHOTO_ACCEPT,
  PHOTO_FULL_EDGE,
  PHOTO_MAX_FULL_BYTES,
  PHOTO_MAX_THUMB_BYTES,
  PHOTO_MAX_UPLOAD_BYTES,
  PHOTO_THUMB_EDGE,
  photoUrl,
  type ReviewPhoto,
} from "../photos";

type Item =
  | { kind: "saved"; key: string; photo: ReviewPhoto }
  | {
      kind: "new";
      key: string;
      preview: string;
      full: Blob;
      thumb: Blob;
      width: number;
      height: number;
    };

export type PhotoSync = { ok: boolean; failed: number };
export type PhotoPickerHandle = {
  /** Applies removals, uploads and the order. Call after the review is saved. */
  sync: (fragranceId: string) => Promise<PhotoSync>;
  busy: () => boolean;
};

const ACCEPTED = PHOTO_ACCEPT.split(",");

/** Resizes to fit `edge` (never enlarges) and re-encodes, which also drops
 * EXIF data such as GPS position. WebP, or JPEG where WebP is unavailable. */
async function encode(bitmap: ImageBitmap, edge: number, maxBytes: number) {
  const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas");
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, width, height);
  const toBlob = (type: string, quality: number) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  // Safari cannot encode WebP (it silently returns a PNG): use JPEG there.
  const probe = await toBlob("image/webp", 0.85);
  const type = probe?.type === "image/webp" ? "image/webp" : "image/jpeg";
  for (const quality of [0.85, 0.75, 0.65]) {
    const blob = type === "image/webp" && quality === 0.85 ? probe : await toBlob(type, quality);
    if (blob && blob.size <= maxBytes) return { blob, width, height };
  }
  throw new Error("tooLarge");
}

async function prepare(file: File) {
  // imageOrientation: photos taken in portrait keep their orientation.
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const full = await encode(bitmap, PHOTO_FULL_EDGE, PHOTO_MAX_FULL_BYTES);
    const thumb = await encode(bitmap, PHOTO_THUMB_EDGE, PHOTO_MAX_THUMB_BYTES);
    return { full: full.blob, thumb: thumb.blob, width: full.width, height: full.height };
  } finally {
    bitmap.close();
  }
}

/**
 * "Add photos" for the review editor: pick from the gallery/computer or drop
 * files, preview, remove and reorder before publishing. Nothing is uploaded
 * until the review is saved (then `sync` runs).
 */
export function ReviewPhotoPicker({
  saved,
  ref,
  onBusyChange,
}: {
  saved: ReviewPhoto[];
  ref: Ref<PhotoPickerHandle>;
  onBusyChange?: (busy: boolean) => void;
}) {
  const t = useTranslations("ReviewPhotos");
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>(() =>
    saved.map((photo) => ({ kind: "saved", key: photo.id, photo })),
  );
  const [processing, setProcessing] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [dragKey, setDragKey] = useState<string | null>(null);
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    onBusyChange?.(processing > 0 || uploading);
  }, [processing, uploading, onBusyChange]);

  // Free the preview URLs when leaving.
  useEffect(
    () => () => {
      for (const item of itemsRef.current)
        if (item.kind === "new") URL.revokeObjectURL(item.preview);
    },
    [],
  );

  useImperativeHandle(ref, () => ({
    busy: () => processing > 0 || uploading,
    async sync(fragranceId) {
      const current = itemsRef.current;
      const keep = new Set(current.filter((i) => i.kind === "saved").map((i) => i.key));
      const removed = saved.filter((photo) => !keep.has(photo.id));
      const added = current.filter((i) => i.kind === "new");
      const reordered =
        current
          .filter((i) => i.kind === "saved")
          .map((i) => i.key)
          .join() !==
        saved
          .filter((p) => keep.has(p.id))
          .map((p) => p.id)
          .join();
      if (!removed.length && !added.length && !reordered) return { ok: true, failed: 0 };

      setUploading(true);
      setError(null);
      let failed = 0;
      for (const photo of removed) {
        if (!(await deleteReviewPhoto(photo.id)).ok) failed++;
      }
      // Uploads one by one (each request stays small), in display order.
      const ids = new Map<string, string>();
      for (const item of added) {
        const form = new FormData();
        form.set("full", item.full);
        form.set("thumb", item.thumb);
        form.set("width", String(item.width));
        form.set("height", String(item.height));
        const result = await uploadReviewPhoto(fragranceId, form);
        if (result.ok) ids.set(item.key, result.photo.id);
        else {
          failed++;
          setError(t(`errors.${result.error}`));
        }
      }
      const order = current
        .map((item) => (item.kind === "saved" ? item.key : ids.get(item.key)))
        .filter((id): id is string => Boolean(id));
      if (order.length && !(await setReviewPhotoOrder(order)).ok) failed++;
      setUploading(false);
      return { ok: failed === 0, failed };
    },
  }));

  async function addFiles(files: FileList | File[]) {
    setError(null);
    const list = Array.from(files);
    const room = MAX_PHOTOS - itemsRef.current.length;
    if (room <= 0) {
      setError(t("errors.tooMany"));
      return;
    }
    if (list.length > room) setError(t("errors.tooMany"));
    for (const file of list.slice(0, room)) {
      if (!ACCEPTED.includes(file.type)) {
        setError(t("errors.invalid"));
        continue;
      }
      if (file.size > PHOTO_MAX_UPLOAD_BYTES) {
        setError(t("errors.tooLarge"));
        continue;
      }
      setProcessing((n) => n + 1);
      try {
        const ready = await prepare(file);
        const key = `new-${crypto.randomUUID()}`;
        setItems((current) =>
          current.length >= MAX_PHOTOS
            ? current
            : [
                ...current,
                { kind: "new", key, preview: URL.createObjectURL(ready.thumb), ...ready },
              ],
        );
      } catch {
        setError(t("errors.invalid"));
      } finally {
        setProcessing((n) => n - 1);
      }
    }
  }

  function remove(key: string) {
    setItems((current) => {
      const item = current.find((i) => i.key === key);
      if (item?.kind === "new") URL.revokeObjectURL(item.preview);
      return current.filter((i) => i.key !== key);
    });
  }

  function move(key: string, to: number) {
    setItems((current) => {
      const from = current.findIndex((i) => i.key === key);
      if (from < 0 || to < 0 || to >= current.length || from === to) return current;
      const next = [...current];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  }

  const full = items.length >= MAX_PHOTOS;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <span className="eyebrow">
          {t("title")}{" "}
          <span className="font-normal text-fg-faint normal-case">· {t("optional")}</span>
        </span>
        <span className="folio tabular-nums">
          {t("count", { count: items.length, max: MAX_PHOTOS })}
        </span>
      </div>

      {items.length > 0 ? (
        <ol aria-label={t("selected")} className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {items.map((item, index) => (
            <li
              key={item.key}
              draggable
              onDragStart={(event) => {
                setDragKey(item.key);
                event.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={(event) => {
                if (!dragKey) return;
                event.preventDefault();
                if (dragKey !== item.key) move(dragKey, index);
              }}
              onDragEnd={() => setDragKey(null)}
              className={cn(
                "group/item relative aspect-square cursor-grab overflow-hidden rounded-md bg-elevated ring-1 ring-line ring-inset active:cursor-grabbing",
                dragKey === item.key && "opacity-40",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.kind === "new" ? item.preview : photoUrl(item.photo.thumb_path)}
                alt={t("previewAlt", { number: index + 1 })}
                className="h-full w-full object-cover"
                draggable={false}
              />
              {index === 0 ? (
                <span className="absolute top-1.5 left-1.5 rounded bg-canvas/80 px-1.5 py-0.5 text-[0.625rem] font-semibold text-fg backdrop-blur">
                  {t("cover")}
                </span>
              ) : null}
              {item.kind === "new" ? (
                <span
                  className="absolute bottom-1.5 left-1.5 size-2 rounded-full bg-accent"
                  title={t("pending")}
                />
              ) : null}
              <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1 bg-gradient-to-t from-black/60 to-transparent p-1.5 opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within/item:opacity-100 sm:group-hover/item:opacity-100">
                <button
                  type="button"
                  onClick={() => move(item.key, index - 1)}
                  disabled={index === 0}
                  aria-label={t("moveLeft", { number: index + 1 })}
                  className="grid size-7 place-items-center rounded bg-black/50 text-white hover:bg-black/70 disabled:opacity-30"
                >
                  <svg viewBox="0 0 24 24" className="size-3.5" aria-hidden="true">
                    <path
                      d="M15 5l-7 7 7 7"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => move(item.key, index + 1)}
                  disabled={index === items.length - 1}
                  aria-label={t("moveRight", { number: index + 1 })}
                  className="grid size-7 place-items-center rounded bg-black/50 text-white hover:bg-black/70 disabled:opacity-30"
                >
                  <svg viewBox="0 0 24 24" className="size-3.5" aria-hidden="true">
                    <path
                      d="M9 5l7 7-7 7"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => remove(item.key)}
                  aria-label={t("remove", { number: index + 1 })}
                  className="grid size-7 place-items-center rounded bg-black/50 text-white hover:bg-danger"
                >
                  <svg viewBox="0 0 24 24" className="size-3.5" aria-hidden="true">
                    <path
                      d="M6 6l12 12M18 6L6 18"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              </div>
            </li>
          ))}
          {processing > 0
            ? Array.from({ length: processing }, (_, i) => (
                <li
                  key={`processing-${i}`}
                  aria-hidden="true"
                  className="aspect-square animate-pulse rounded-md bg-elevated ring-1 ring-line ring-inset"
                />
              ))
            : null}
        </ol>
      ) : null}

      {!full ? (
        <label
          htmlFor={inputId}
          onDragOver={(event) => {
            if (dragKey) return;
            event.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(event) => {
            if (dragKey) return;
            event.preventDefault();
            setDragOver(false);
            void addFiles(event.dataTransfer.files);
          }}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-md border border-dashed px-4 py-5 text-center transition-colors",
            dragOver
              ? "border-accent bg-accent/10"
              : "border-line-strong hover:border-fg-faint hover:bg-elevated/50",
          )}
        >
          <span className="flex items-center gap-2 text-sm font-semibold text-fg">
            <svg viewBox="0 0 24 24" className="size-4.5 text-accent" aria-hidden="true">
              <rect
                x="3"
                y="5"
                width="18"
                height="14"
                rx="2"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
              />
              <circle cx="9" cy="10" r="1.6" fill="currentColor" />
              <path
                d="M4 17l5-5 4 4 3-3 4 4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
            </svg>
            {t("add")}
          </span>
          <span className="text-xs text-fg-faint">{t("hint", { max: MAX_PHOTOS })}</span>
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept={PHOTO_ACCEPT}
            multiple
            className="sr-only"
            onChange={(event) => {
              if (event.target.files) void addFiles(event.target.files);
              event.target.value = "";
            }}
          />
        </label>
      ) : null}

      {uploading ? (
        <p role="status" className="text-xs text-fg-muted">
          {t("uploading")}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
