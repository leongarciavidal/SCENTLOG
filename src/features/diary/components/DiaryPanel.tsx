"use client";

import { useTranslations } from "next-intl";
import { useActionState, useState, useTransition } from "react";

import { Button } from "@/components/ui/Button";
import { FormAlert } from "@/components/ui/FormAlert";
import { SubmitButton } from "@/components/ui/SubmitButton";
import type { FormState } from "@/lib/forms";
import { cn } from "@/lib/utils";

import { removeDiaryEntry, saveDiaryEntry } from "../actions";
import {
  isVisibleStatus,
  VISIBLE_STATUSES,
  type DiaryStatus,
  type VisibleStatus,
} from "../schemas";
import { RatingInput } from "./RatingInput";

type Entry = {
  status: DiaryStatus;
  rating: number | null;
  notes: string | null;
  is_private: boolean;
  added_on: string;
  quantity: number;
  bottle_sizes_ml: number[];
  tags: string[];
};

export function DiaryPanel({
  fragranceId,
  entry,
  today,
}: {
  fragranceId: string;
  entry: Entry | null;
  today: string;
}) {
  const t = useTranslations("Diary");
  const te = useTranslations("Forms.errors");
  const [state, action] = useActionState(saveDiaryEntry.bind(null, fragranceId), {
    status: "idle",
  } as FormState);
  // Entries created by a review ("tested") are not part of the collection.
  const visibleEntry = entry && isVisibleStatus(entry.status) ? entry : null;
  const [status, setStatus] = useState<VisibleStatus>(
    visibleEntry && isVisibleStatus(visibleEntry.status) ? visibleEntry.status : "owned",
  );
  const [removing, startRemoving] = useTransition();
  const exists = Boolean(visibleEntry);

  function handleRemove() {
    if (!window.confirm(t("removeConfirm"))) return;
    startRemoving(async () => {
      await removeDiaryEntry(fragranceId);
    });
  }

  return (
    <form
      action={action}
      aria-label={t("title")}
      className="flex flex-col gap-6 rounded-xl border border-line bg-surface p-5 sm:p-6"
    >
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-serif text-h2">{t("title")}</h2>
        {exists ? (
          <span className="rounded-sm bg-accent/15 px-2 py-0.5 text-meta font-semibold tracking-[0.08em] text-accent uppercase">
            {t("inDiary")}
          </span>
        ) : null}
      </div>

      <FormAlert state={state} />

      <fieldset className="flex flex-col gap-3">
        <legend className="eyebrow mb-2">{t("status")}</legend>
        <div className="grid grid-cols-2 gap-1 rounded-md bg-elevated p-1">
          {VISIBLE_STATUSES.map((code) => (
            <label key={code} className="relative">
              <input
                type="radio"
                name="status"
                value={code}
                checked={status === code}
                onChange={() => setStatus(code)}
                className="peer sr-only"
              />
              <span
                className={cn(
                  "flex h-8 cursor-pointer items-center justify-center rounded-sm text-secondary font-semibold peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-accent",
                  status === code
                    ? "bg-accent text-canvas"
                    : "text-fg-muted hover:bg-line-strong/50 hover:text-fg",
                )}
              >
                {t(`statuses.${code}`)}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {status === "owned" ? (
        <div className="grid gap-6 sm:grid-cols-[8rem_1fr]">
          <label className="flex flex-col gap-2">
            <span className="eyebrow">{t("quantity")}</span>
            <input
              type="number"
              name="quantity"
              min={1}
              max={99}
              inputMode="numeric"
              defaultValue={state.values?.quantity ?? entry?.quantity ?? 1}
              aria-invalid={state.fieldErrors?.quantity ? true : undefined}
              className="h-10 rounded-sm border border-line-strong bg-elevated px-3 text-sm text-fg tabular-nums hover:border-fg-faint focus:border-accent focus:outline-none aria-invalid:border-danger"
            />
            {state.fieldErrors?.quantity ? (
              <span className="text-sm text-danger">{te(state.fieldErrors.quantity)}</span>
            ) : null}
          </label>
          <label className="flex flex-col gap-2">
            <span className="eyebrow">{t("sizes")}</span>
            <input
              type="text"
              name="bottle_sizes_ml"
              inputMode="numeric"
              autoComplete="off"
              placeholder={t("sizesPlaceholder")}
              defaultValue={
                state.values?.bottle_sizes_ml ?? entry?.bottle_sizes_ml.join(", ") ?? ""
              }
              aria-invalid={state.fieldErrors?.bottle_sizes_ml ? true : undefined}
              aria-describedby="diary-sizes-hint"
              className="h-10 rounded-sm border border-line-strong bg-elevated px-3 text-sm text-fg placeholder:text-fg-faint hover:border-fg-faint focus:border-accent focus:outline-none aria-invalid:border-danger"
            />
            <span id="diary-sizes-hint" className="text-xs text-fg-faint">
              {t("sizesHint")}
            </span>
            {state.fieldErrors?.bottle_sizes_ml ? (
              <span className="text-sm text-danger">{te(state.fieldErrors.bottle_sizes_ml)}</span>
            ) : null}
          </label>
        </div>
      ) : null}

      <RatingInput name="rating" defaultValue={entry?.rating ?? null} />

      <label className="flex flex-col gap-2">
        <span className="eyebrow">{t("tags")}</span>
        <input
          type="text"
          name="tags"
          autoComplete="off"
          placeholder={t("tagsPlaceholder")}
          defaultValue={state.values?.tags ?? visibleEntry?.tags.join(", ") ?? ""}
          aria-invalid={state.fieldErrors?.tags ? true : undefined}
          aria-describedby="diary-tags-hint"
          className="h-10 rounded-sm border border-line-strong bg-elevated px-3 text-sm text-fg placeholder:text-fg-faint hover:border-fg-faint focus:border-accent focus:outline-none aria-invalid:border-danger"
        />
        <span id="diary-tags-hint" className="text-xs text-fg-faint">
          {t("tagsHint")}
        </span>
        {state.fieldErrors?.tags ? (
          <span className="text-sm text-danger">{te(state.fieldErrors.tags)}</span>
        ) : null}
      </label>

      <label className="flex flex-col gap-2">
        <span className="eyebrow">{t("notes")}</span>
        <textarea
          name="notes"
          defaultValue={state.values?.notes ?? entry?.notes ?? ""}
          maxLength={2000}
          placeholder={t("notesPlaceholder")}
          className="min-h-24 resize-y rounded-sm border border-line-strong bg-elevated px-3 py-2.5 text-sm leading-relaxed text-fg placeholder:text-fg-faint hover:border-fg-faint focus:border-accent focus:outline-none"
        />
        {state.fieldErrors?.notes ? (
          <span className="text-sm text-danger">{te(state.fieldErrors.notes)}</span>
        ) : null}
      </label>

      <div className="grid gap-6 sm:grid-cols-2">
        <label className="flex flex-col gap-2">
          <span className="eyebrow">{t("date")}</span>
          <input
            type="date"
            name="added_on"
            max={today}
            defaultValue={state.values?.added_on ?? entry?.added_on ?? today}
            className="h-10 rounded-sm border border-line-strong bg-elevated px-3 text-sm text-fg [color-scheme:dark] hover:border-fg-faint focus:border-accent focus:outline-none"
          />
          {state.fieldErrors?.added_on ? (
            <span className="text-sm text-danger">{te(state.fieldErrors.added_on)}</span>
          ) : null}
        </label>
        <label className="flex items-start gap-3 sm:pt-7">
          <input
            type="checkbox"
            name="is_private"
            defaultChecked={entry?.is_private ?? false}
            className="mt-1 size-4 accent-[var(--color-accent)]"
          />
          <span className="flex flex-col gap-1">
            <span className="text-sm text-fg">{t("private")}</span>
            <span className="text-xs text-fg-faint">{t("privateHint")}</span>
          </span>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton>{exists ? t("update") : t("save")}</SubmitButton>
        {exists ? (
          <Button variant="ghost" onClick={handleRemove} disabled={removing}>
            {t("remove")}
          </Button>
        ) : null}
      </div>
    </form>
  );
}
