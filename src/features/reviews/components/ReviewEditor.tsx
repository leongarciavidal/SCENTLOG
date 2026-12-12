"use client";

import { useTranslations } from "next-intl";
import { useActionState, useEffect, useRef, useState } from "react";

import { FormAlert } from "@/components/ui/FormAlert";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { RatingInput } from "@/features/diary/components/RatingInput";
import type { FormState } from "@/lib/forms";
import { cn } from "@/lib/utils";

import { saveReview } from "../actions";
import type { ReviewPhoto } from "../photos";
import {
  REVIEW_DIMENSIONS,
  REVIEW_MAX_LENGTH,
  REVIEW_SEASONS,
  REVIEW_TIMES,
  type ReviewDimension,
} from "../constants";
import { ReviewPhotoPicker, type PhotoPickerHandle } from "./ReviewPhotoPicker";

type Existing = {
  body: string;
  photos?: ReviewPhoto[];
  seasons?: string[];
  times?: string[];
} & Record<ReviewDimension, number | null>;

type Draft = { body: string; savedAt: number };
const draftKey = (fragranceId: string) => `scentlog:review-draft:${fragranceId}`;

function readDraft(fragranceId: string): Draft | null {
  try {
    const raw = localStorage.getItem(draftKey(fragranceId));
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    return null;
  }
}
function writeDraft(fragranceId: string, body: string) {
  try {
    if (body.trim())
      localStorage.setItem(draftKey(fragranceId), JSON.stringify({ body, savedAt: Date.now() }));
    else localStorage.removeItem(draftKey(fragranceId));
  } catch {
    // Private mode or storage full: the draft simply is not kept.
  }
}

function DimensionInput({
  name,
  label,
  defaultValue,
  onChange,
}: {
  name: string;
  label: string;
  defaultValue: number | null;
  onChange: (value: number | null) => void;
}) {
  const t = useTranslations("Reviews");
  const [value, setValue] = useState<number | null>(defaultValue);
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-xs text-fg-muted">{label}</legend>
      <div className="flex gap-0.5 rounded-md bg-elevated p-0.5">
        {[null, 1, 2, 3, 4, 5].map((option) => (
          <label key={option ?? "none"} className="flex-1">
            <input
              type="radio"
              name={`${name}-choice`}
              checked={value === option}
              onChange={() => {
                setValue(option);
                onChange(option);
              }}
              className="peer sr-only"
              aria-label={
                option === null ? `${label}: ${t("dimensionNone")}` : `${label}: ${option}/5`
              }
            />
            <span
              className={cn(
                "press flex h-9 cursor-pointer items-center justify-center border-l border-line-strong text-xs peer-focus-visible:outline peer-focus-visible:outline-1 peer-focus-visible:-outline-offset-2 peer-focus-visible:outline-accent first:border-l-0",
                value === option
                  ? "bg-accent text-canvas"
                  : "text-fg-faint hover:bg-line-strong/50 hover:text-fg",
              )}
            >
              {option ?? t("dimensionNone")}
            </span>
          </label>
        ))}
      </div>
      <input type="hidden" name={name} value={value ?? ""} />
    </fieldset>
  );
}

/** Multiple choice as toggle chips backed by real checkboxes. */
function ToggleGroup({
  name,
  legend,
  options,
  labels,
  defaultValue,
}: {
  name: string;
  legend: string;
  options: readonly string[];
  labels: (option: string) => string;
  defaultValue: string[];
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-xs text-fg-muted">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option} className="cursor-pointer">
            <input
              type="checkbox"
              name={name}
              value={option}
              defaultChecked={defaultValue.includes(option)}
              className="peer sr-only"
            />
            <span className="chip press inline-block select-none peer-checked:border-accent peer-checked:bg-accent peer-checked:text-canvas peer-focus-visible:outline peer-focus-visible:outline-1 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent">
              {labels(option)}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ReviewEditor({
  fragranceId,
  existing,
  rating,
}: {
  fragranceId: string;
  existing: Existing | null;
  /** The user's current rating (diary entry), edited here as well. */
  rating: number | null;
}) {
  const t = useTranslations("Reviews");
  const te = useTranslations("Forms.errors");
  const photos = useRef<PhotoPickerHandle>(null);
  const [photosBusy, setPhotosBusy] = useState(false);
  const [mode, setMode] = useState<"write" | "preview">("write");
  const [body, setBody] = useState(existing?.body ?? "");
  const [dims, setDims] = useState<Record<string, number | null>>(() =>
    Object.fromEntries(REVIEW_DIMENSIONS.map((key) => [key, existing?.[key] ?? null])),
  );
  const [restored, setRestored] = useState(false);

  // The review is saved first (photos need it), then the photo changes.
  const [state, action] = useActionState(
    async (previous: FormState, formData: FormData) => {
      const saved = await saveReview(fragranceId, previous, formData);
      if (saved.status !== "success") return saved;
      writeDraft(fragranceId, "");
      setRestored(false);
      if (!photos.current) return saved;
      const sync = await photos.current.sync(fragranceId);
      return sync.ok
        ? saved
        : { ...saved, status: "error" as const, formError: "photosFailed" as const };
    },
    { status: "idle" } as FormState,
  );
  const savedPhotos = existing?.photos ?? [];

  // An unsent draft from an earlier visit comes back (only if it differs).
  useEffect(() => {
    const draft = readDraft(fragranceId);
    if (draft && draft.body !== (existing?.body ?? "")) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reading localStorage after hydration
      setBody(draft.body);
      setRestored(true);
    }
  }, [fragranceId, existing?.body]);

  // Keep the draft while typing (debounced); cleared once published.
  useEffect(() => {
    if (body === (existing?.body ?? "")) return;
    const timer = setTimeout(() => writeDraft(fragranceId, body), 600);
    return () => clearTimeout(timer);
  }, [body, fragranceId, existing?.body]);

  const remaining = REVIEW_MAX_LENGTH - body.length;
  const words = body.trim() ? body.trim().split(/\s+/).length : 0;
  const filledDims = REVIEW_DIMENSIONS.filter((key) => dims[key] !== null);

  return (
    <form
      id="review"
      action={action}
      aria-label={existing ? t("edit") : t("write")}
      className="flex scroll-mt-24 flex-col gap-6 border-t-2 border-rule bg-surface/70 p-5 sm:p-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 className="text-h2">{existing ? t("edit") : t("write")}</h2>
        <div
          role="tablist"
          aria-label={t("modeLabel")}
          className="flex gap-1 rounded-md bg-elevated p-0.5 text-sm"
        >
          {(["write", "preview"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={cn(
                "press rounded px-3 py-1.5",
                mode === m ? "bg-surface text-fg shadow-sm" : "text-fg-muted hover:text-fg",
              )}
            >
              {t(m === "write" ? "modeWrite" : "modePreview")}
            </button>
          ))}
        </div>
      </div>
      <FormAlert state={state} />
      {restored ? (
        <p
          role="status"
          className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-fg-muted"
        >
          {t("draftRestored")}
          <button
            type="button"
            className="link-underline text-xs"
            onClick={() => {
              setBody(existing?.body ?? "");
              writeDraft(fragranceId, "");
              setRestored(false);
            }}
          >
            {t("draftDiscard")}
          </button>
        </p>
      ) : null}

      <div className={cn(mode === "preview" && "hidden")}>
        <RatingInput key={rating ?? "none"} name="rating" defaultValue={rating} />
      </div>

      <label className={cn("flex flex-col gap-2", mode === "preview" && "hidden")}>
        <span className="eyebrow">{t("bodyLabel")}</span>
        <textarea
          name="body"
          required
          maxLength={REVIEW_MAX_LENGTH}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder={t("bodyPlaceholder")}
          aria-invalid={state.fieldErrors?.body ? true : undefined}
          aria-describedby="review-count"
          className="min-h-48 resize-y rounded-md border border-line-strong bg-surface px-4 py-3 text-body leading-[1.7] text-fg placeholder:text-fg-faint hover:border-fg-faint focus:border-accent focus:outline-none aria-invalid:border-danger"
        />
        <span id="review-count" className="folio flex justify-between gap-4">
          <span>{t("words", { count: words })}</span>
          <span className={cn(remaining < 200 && "text-danger")}>
            {t("charsLeft", { count: remaining })}
          </span>
        </span>
        {state.fieldErrors?.body ? (
          <span className="text-sm text-danger">{te(state.fieldErrors.body)}</span>
        ) : null}
      </label>

      {mode === "preview" ? (
        <div className="flex flex-col gap-4 border-l-2 border-accent pl-5" aria-live="polite">
          <p className="eyebrow">{t("previewTitle")}</p>
          {body.trim() ? (
            <p className="max-w-3xl text-body leading-[1.7] whitespace-pre-line text-fg">{body}</p>
          ) : (
            <p className="text-fg-faint">{t("previewEmpty")}</p>
          )}
          {filledDims.length > 0 ? (
            <p className="folio">
              {filledDims.map((key) => `${t(`dimensions.${key}`)} ${dims[key]}/5`).join(" · ")}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className={cn("flex flex-col gap-5", mode === "preview" && "hidden")}>
        <div className="flex flex-col gap-1">
          <span className="eyebrow">{t("dimensionsTitle")}</span>
          <span className="text-xs text-fg-faint">{t("dimensionsHint")}</span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {REVIEW_DIMENSIONS.map((key) => (
            <DimensionInput
              key={key}
              name={key}
              label={t(`dimensions.${key}`)}
              defaultValue={existing?.[key] ?? null}
              onChange={(value) => setDims((d) => ({ ...d, [key]: value }))}
            />
          ))}
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <ToggleGroup
            name="seasons"
            legend={t("seasonsLabel")}
            options={REVIEW_SEASONS}
            labels={(o) => t(`seasons.${o as (typeof REVIEW_SEASONS)[number]}`)}
            defaultValue={existing?.seasons ?? []}
          />
          <ToggleGroup
            name="times"
            legend={t("timesLabel")}
            options={REVIEW_TIMES}
            labels={(o) => t(`times.${o as (typeof REVIEW_TIMES)[number]}`)}
            defaultValue={existing?.times ?? []}
          />
        </div>
      </div>

      {/* Remounts when the saved photos change (after a save) to start clean. */}
      <div className={cn(mode === "preview" && "hidden")}>
        <ReviewPhotoPicker
          key={savedPhotos.map((photo) => `${photo.id}:${photo.position}`).join()}
          ref={photos}
          saved={savedPhotos}
          onBusyChange={setPhotosBusy}
        />
      </div>
      {!existing ? <p className="text-xs text-fg-faint">{t("autoDiary")}</p> : null}
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton disabled={photosBusy || !body.trim()}>
          {existing ? t("update") : t("publish")}
        </SubmitButton>
        {mode === "write" && body.trim() ? (
          <button
            type="button"
            onClick={() => setMode("preview")}
            className="link-underline text-sm text-fg-muted"
          >
            {t("previewFirst")}
          </button>
        ) : null}
      </div>
    </form>
  );
}
