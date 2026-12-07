"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, useTransition, type PointerEvent } from "react";

import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

import { removeBanner, setBannerPosition, uploadBanner, type BannerResult } from "../actions";
import {
  BANNER_MAX_HEIGHT,
  BANNER_MAX_STORED_BYTES,
  BANNER_MAX_UPLOAD_BYTES,
  BANNER_MAX_WIDTH,
  BANNER_MIME_TYPES,
  bannerUrl,
  clampPosition,
} from "../banner";

/** Below this width a banner starts to look soft on large screens. */
const LOW_RES_WIDTH = 1500;

type Size = { width: number; height: number };
type Draft = {
  url: string;
  /** New file to upload; null when only the framing of the saved banner changes. */
  blob: Blob | null;
  size: Size | null;
  x: number;
  y: number;
};
type ErrorKey = Exclude<BannerResult, { ok: true }>["error"];

/**
 * Fits the photo inside 2400×1600 (never enlarging it) and encodes it as
 * WebP (JPEG where WebP encoding is unavailable), lowering the quality only
 * if the result is still too heavy.
 */
async function resizeBanner(file: File): Promise<{ blob: Blob; size: Size }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, BANNER_MAX_WIDTH / bitmap.width, BANNER_MAX_HEIGHT / bitmap.height);
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas not supported");
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const encode = (type: string, quality: number) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  // Safari cannot encode WebP (it silently returns a PNG): use JPEG there.
  const probe = await encode("image/webp", 0.9);
  const type = probe?.type === "image/webp" ? "image/webp" : "image/jpeg";
  for (const quality of [0.9, 0.82, 0.72]) {
    const blob = type === "image/webp" && quality === 0.9 ? probe : await encode(type, quality);
    if (blob && blob.size <= BANNER_MAX_STORED_BYTES) return { blob, size: { width, height } };
  }
  throw new Error("tooLarge");
}

/**
 * How far the image can move inside a frame with object-fit: cover, in pixels
 * (0 on an axis where the image fits exactly).
 */
function overflow(frame: DOMRect, size: Size) {
  const scale = Math.max(frame.width / size.width, frame.height / size.height);
  return {
    x: size.width * scale - frame.width,
    y: size.height * scale - frame.height,
  };
}

export function BannerEditor({
  initialPath,
  initialX,
  initialY,
}: {
  initialPath: string | null;
  initialX: number;
  initialY: number;
}) {
  const t = useTranslations("Banner");
  const inputRef = useRef<HTMLInputElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  const [saved, setSaved] = useState({ path: initialPath, x: initialX, y: initialY });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState<ErrorKey | null>(null);
  const [status, setStatus] = useState<"saved" | "removed" | null>(null);
  const [pending, startTransition] = useTransition();

  const savedUrl = bannerUrl(saved.path);
  const busy = pending || preparing;

  // Object URLs of discarded drafts are released.
  useEffect(() => {
    const url = draft?.blob ? draft.url : null;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [draft?.url, draft?.blob]);

  async function handleFile(file: File | undefined) {
    if (inputRef.current) inputRef.current.value = "";
    if (!file) return;
    setError(null);
    setStatus(null);
    if (!(BANNER_MIME_TYPES as readonly string[]).includes(file.type)) {
      setError("invalid");
      return;
    }
    if (file.size > BANNER_MAX_UPLOAD_BYTES) {
      setError("tooLarge");
      return;
    }
    setPreparing(true);
    try {
      const { blob, size } = await resizeBanner(file);
      setDraft({ url: URL.createObjectURL(blob), blob, size, x: 50, y: 50 });
    } catch (cause) {
      setError(cause instanceof Error && cause.message === "tooLarge" ? "tooLarge" : "invalid");
    } finally {
      setPreparing(false);
    }
  }

  function adjustSaved() {
    if (!savedUrl) return;
    setError(null);
    setStatus(null);
    setDraft({ url: savedUrl, blob: null, size: null, x: saved.x, y: saved.y });
  }

  function move(dx: number, dy: number) {
    setDraft((current) =>
      current
        ? { ...current, x: clampPosition(current.x + dx), y: clampPosition(current.y + dy) }
        : current,
    );
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!draft) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { px: event.clientX, py: event.clientY, x: draft.x, y: draft.y };
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start || !draft?.size || !frameRef.current) return;
    const room = overflow(frameRef.current.getBoundingClientRect(), draft.size);
    // Dragging the photo to the left reveals more of its right side.
    const x = room.x > 1 ? start.x - ((event.clientX - start.px) / room.x) * 100 : start.x;
    const y = room.y > 1 ? start.y - ((event.clientY - start.py) / room.y) * 100 : start.y;
    setDraft({ ...draft, x: clampPosition(x), y: clampPosition(y) });
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (!draft) return;
    const step = event.shiftKey ? 10 : 2;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [step, 0],
      ArrowRight: [-step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    };
    const delta = moves[event.key];
    if (!delta) return;
    event.preventDefault();
    move(...delta);
  }

  function apply(result: BannerResult, done: "saved" | "removed") {
    if (result.ok) {
      setSaved({ path: result.path, x: result.x, y: result.y });
      setDraft(null);
      setStatus(done);
    } else {
      setError(result.error);
    }
  }

  function save() {
    if (!draft) return;
    setError(null);
    const { blob, x, y } = draft;
    startTransition(async () => {
      try {
        if (blob) {
          const formData = new FormData();
          formData.append("banner", new File([blob], "banner", { type: blob.type }));
          formData.append("x", String(x));
          formData.append("y", String(y));
          apply(await uploadBanner(formData), "saved");
        } else {
          apply(await setBannerPosition(x, y), "saved");
        }
      } catch {
        setError("unknown");
      }
    });
  }

  function remove() {
    if (!window.confirm(t("removeConfirm"))) return;
    setError(null);
    startTransition(async () => {
      try {
        apply(await removeBanner(), "removed");
      } catch {
        setError("unknown");
      }
    });
  }

  const shown = draft ?? (savedUrl ? { url: savedUrl, x: saved.x, y: saved.y } : null);
  const lowRes = draft?.size ? draft.size.width < LOW_RES_WIDTH : false;

  return (
    <section id="banner" className="flex scroll-mt-24 flex-col gap-4">
      <h2 className="section-title">{t("title")}</h2>
      <p className="text-xs text-fg-faint">{t("hint")}</p>

      <div className="flex flex-col gap-3">
        <div
          ref={frameRef}
          role={draft ? "group" : undefined}
          tabIndex={draft ? 0 : undefined}
          aria-label={draft ? t("frameLabel") : undefined}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          onKeyDown={onKeyDown}
          className={cn(
            "relative aspect-[3/1] w-full overflow-hidden rounded-sm bg-elevated ring-1 ring-line",
            draft && "cursor-grab touch-none select-none active:cursor-grabbing",
            "focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none",
          )}
        >
          {shown ? (
            // Local preview of a file that is not uploaded yet: next/image does not apply.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={shown.url}
              alt=""
              draggable={false}
              onLoad={(event) => {
                const image = event.currentTarget;
                setDraft((current) =>
                  current && !current.size && current.url === shown.url
                    ? {
                        ...current,
                        size: { width: image.naturalWidth, height: image.naturalHeight },
                      }
                    : current,
                );
              }}
              className={cn("size-full object-cover", busy && "opacity-60")}
              style={{ objectPosition: `${shown.x}% ${shown.y}%` }}
            />
          ) : (
            <p className="flex size-full items-center justify-center px-6 text-center text-xs text-fg-muted">
              {t("empty")}
            </p>
          )}
          {busy ? (
            // The buttons announce the same state; this is the visual cue.
            <span
              aria-hidden="true"
              className="absolute inset-0 flex items-center justify-center text-xs tracking-[0.08em] text-fg uppercase"
            >
              {preparing ? t("preparing") : t("saving")}
            </span>
          ) : null}
        </div>

        {draft ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <p className="text-xs text-fg-faint">{t("dragHint")}</p>
            {/* Phones show the banner a little narrower: preview that crop too. */}
            <figure className="flex shrink-0 flex-col gap-1.5">
              <div className="aspect-[5/2] w-40 overflow-hidden rounded-sm bg-elevated ring-1 ring-line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={draft.url}
                  alt=""
                  draggable={false}
                  className="size-full object-cover"
                  style={{ objectPosition: `${draft.x}% ${draft.y}%` }}
                />
              </div>
              <figcaption className="text-[0.625rem] tracking-[0.08em] text-fg-faint uppercase">
                {t("mobile")}
              </figcaption>
            </figure>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {draft ? (
          <>
            <Button disabled={busy} onClick={save}>
              {pending ? t("saving") : t("save")}
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => setDraft(null)}>
              {t("cancel")}
            </Button>
            <Button
              variant="ghost"
              disabled={busy || (draft.x === 50 && draft.y === 50)}
              onClick={() => setDraft({ ...draft, x: 50, y: 50 })}
            >
              {t("center")}
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" disabled={busy} onClick={() => inputRef.current?.click()}>
              {preparing ? t("preparing") : savedUrl ? t("change") : t("upload")}
            </Button>
            {savedUrl ? (
              <>
                <Button variant="ghost" disabled={busy} onClick={adjustSaved}>
                  {t("adjust")}
                </Button>
                <Button variant="ghost" disabled={busy} onClick={remove}>
                  {t("remove")}
                </Button>
              </>
            ) : null}
          </>
        )}
      </div>

      {lowRes ? <p className="text-xs text-fg-muted">{t("lowRes")}</p> : null}
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {t(`errors.${error}`)}
        </p>
      ) : null}
      {status && !error ? (
        <p role="status" className="text-sm text-accent">
          {t(status)}
        </p>
      ) : null}

      <input
        ref={inputRef}
        type="file"
        accept={BANNER_MIME_TYPES.join(",")}
        className="sr-only"
        tabIndex={-1}
        aria-label={t("upload")}
        onChange={(event) => handleFile(event.target.files?.[0])}
      />
    </section>
  );
}
