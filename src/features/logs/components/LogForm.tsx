"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";

import { FormAlert } from "@/components/ui/FormAlert";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { RatingInput } from "@/features/diary/components/RatingInput";
import type { FormState } from "@/lib/forms";

import { saveLog, type LogField } from "../actions";
import { OCCASIONS } from "../schemas";

const CONTROL =
  "h-10 rounded-sm border border-line-strong bg-elevated px-3 text-sm text-fg placeholder:text-fg-faint hover:border-fg-faint focus:border-accent focus:outline-none aria-invalid:border-danger";

export type EditableLog = {
  id: string;
  worn_on: string;
  rating: number | null;
  note: string | null;
  occasion: string | null;
  tags: string[];
  is_private: boolean;
};

/**
 * Logs one wear/try of a fragrance (new) or edits an existing log. The
 * collection (what you own) is a separate thing: this is the diary.
 */
export function LogForm({
  fragranceId,
  log,
  today,
  compact = false,
}: {
  fragranceId: string;
  log?: EditableLog;
  today: string;
  compact?: boolean;
}) {
  const t = useTranslations("Logs");
  const te = useTranslations("Forms.errors");
  const [state, action] = useActionState(saveLog.bind(null, fragranceId, log?.id ?? null), {
    status: "idle",
  } as FormState<LogField>);
  const v = state.values;

  return (
    <form
      action={action}
      aria-label={log ? t("editTitle") : t("title")}
      className={
        compact
          ? "flex flex-col gap-5 pt-4"
          : "flex flex-col gap-5 rounded-xl border border-line bg-surface p-5 sm:p-6"
      }
    >
      {compact ? null : (
        <div className="flex flex-col gap-1">
          <h2 className="font-serif text-h2">{t("title")}</h2>
          <p className="text-xs text-fg-faint">{t("intro")}</p>
        </div>
      )}
      <FormAlert state={state} />

      <div className="grid gap-5 sm:grid-cols-2">
        <label className="flex flex-col gap-2">
          <span className="eyebrow">{t("date")}</span>
          <input
            type="date"
            name="worn_on"
            max={today}
            required
            defaultValue={v?.worn_on ?? log?.worn_on ?? today}
            aria-invalid={state.fieldErrors?.worn_on ? true : undefined}
            className={`${CONTROL} [color-scheme:dark]`}
          />
          {state.fieldErrors?.worn_on ? (
            <span className="text-sm text-danger">{te(state.fieldErrors.worn_on)}</span>
          ) : null}
        </label>
        <label className="flex flex-col gap-2">
          <span className="eyebrow">{t("occasion")}</span>
          <select
            name="occasion"
            defaultValue={v?.occasion ?? log?.occasion ?? ""}
            className={CONTROL}
          >
            <option value="">{t("noOccasion")}</option>
            {OCCASIONS.map((code) => (
              <option key={code} value={code}>
                {t(`occasions.${code}`)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <RatingInput name="rating" defaultValue={log?.rating ?? null} />

      <label className="flex flex-col gap-2">
        <span className="eyebrow">{t("note")}</span>
        <textarea
          name="note"
          maxLength={2000}
          defaultValue={v?.note ?? log?.note ?? ""}
          placeholder={t("notePlaceholder")}
          className="min-h-20 resize-y rounded-sm border border-line-strong bg-elevated px-3 py-2.5 text-sm leading-relaxed text-fg placeholder:text-fg-faint hover:border-fg-faint focus:border-accent focus:outline-none"
        />
        {state.fieldErrors?.note ? (
          <span className="text-sm text-danger">{te(state.fieldErrors.note)}</span>
        ) : null}
      </label>

      <label className="flex flex-col gap-2">
        <span className="eyebrow">{t("tags")}</span>
        <input
          type="text"
          name="tags"
          autoComplete="off"
          defaultValue={v?.tags ?? log?.tags.join(", ") ?? ""}
          placeholder={t("tagsPlaceholder")}
          aria-invalid={state.fieldErrors?.tags ? true : undefined}
          className={CONTROL}
        />
        <span className="text-xs text-fg-faint">{t("tagsHint")}</span>
        {state.fieldErrors?.tags ? (
          <span className="text-sm text-danger">{te(state.fieldErrors.tags)}</span>
        ) : null}
      </label>

      <label className="flex items-center gap-3">
        <input
          type="checkbox"
          name="is_private"
          defaultChecked={log?.is_private ?? false}
          className="size-4 accent-[var(--color-accent)]"
        />
        <span className="text-sm text-fg">{t("private")}</span>
      </label>

      <SubmitButton className="self-start">{log ? t("update") : t("save")}</SubmitButton>
    </form>
  );
}
