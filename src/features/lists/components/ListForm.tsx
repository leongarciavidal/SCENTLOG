"use client";

import { useLocale, useTranslations } from "next-intl";
import { useActionState } from "react";

import { Field, SelectField, TextAreaField } from "@/components/ui/Field";
import { FormAlert } from "@/components/ui/FormAlert";
import { SubmitButton } from "@/components/ui/SubmitButton";
import type { FormState } from "@/lib/forms";

import { createList, updateList } from "../actions";
import { VIDEO_PLATFORMS } from "../video";

type Values = {
  title: string;
  description: string;
  is_public: boolean;
  is_ranked: boolean;
  video_url: string;
  video_title: string;
  video_platform: string;
};

/** Create (no listId) or edit (listId) a list's title, description and settings. */
export function ListForm({
  listId,
  initial,
  addFragranceId,
}: {
  listId?: string;
  initial?: Values;
  addFragranceId?: string;
}) {
  const t = useTranslations("Lists");
  const locale = useLocale();
  const action = listId ? updateList.bind(null, listId) : createList.bind(null, locale);
  const [state, formAction] = useActionState(action, { status: "idle" } as FormState<
    "title" | "description" | "video_url" | "video_title"
  >);
  const hasVideo = Boolean(state.values?.video_url || initial?.video_url);

  return (
    <form action={formAction} className="flex flex-col gap-7" noValidate>
      <FormAlert state={state} />
      {addFragranceId ? <input type="hidden" name="add" value={addFragranceId} /> : null}
      <Field
        label={t("titleLabel")}
        name="title"
        required
        maxLength={120}
        defaultValue={state.values?.title ?? initial?.title ?? ""}
        error={state.fieldErrors?.title}
      />
      <TextAreaField
        label={t("descriptionLabel")}
        hint={t("descriptionHint")}
        name="description"
        maxLength={2000}
        defaultValue={state.values?.description ?? initial?.description ?? ""}
        error={state.fieldErrors?.description}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        {(["is_public", "is_ranked"] as const).map((name) => (
          <label key={name} className="flex items-start gap-3">
            <input
              type="checkbox"
              name={name}
              defaultChecked={initial ? initial[name] : name === "is_public"}
              className="mt-1 size-4 accent-[var(--color-accent)]"
            />
            <span className="flex flex-col gap-1">
              <span className="text-sm text-fg">
                {name === "is_public" ? t("public") : t("ranked")}
              </span>
              <span className="text-xs text-fg-faint">
                {name === "is_public" ? t("publicHint") : t("rankedHint")}
              </span>
            </span>
          </label>
        ))}
      </div>
      <details open={hasVideo} className="group border-t border-line pt-6">
        <summary className="flex cursor-pointer list-none items-baseline justify-between gap-4 [&::-webkit-details-marker]:hidden">
          <span className="flex flex-col gap-1">
            <span className="text-sm font-semibold text-fg">{t("videoSection")}</span>
            <span className="text-xs text-fg-faint">{t("videoSectionHint")}</span>
          </span>
          <span
            aria-hidden="true"
            className="text-fg-faint transition-transform group-open:rotate-45"
          >
            +
          </span>
        </summary>
        <div className="mt-6 grid gap-6 sm:grid-cols-[1fr_12rem]">
          <Field
            label={t("videoUrl")}
            hint={t("videoUrlHint")}
            name="video_url"
            type="url"
            inputMode="url"
            autoComplete="off"
            placeholder="https://www.youtube.com/watch?v=…"
            maxLength={500}
            defaultValue={state.values?.video_url ?? initial?.video_url ?? ""}
            error={state.fieldErrors?.video_url}
          />
          <SelectField
            label={t("videoPlatform")}
            name="video_platform"
            defaultValue={initial?.video_platform ?? ""}
          >
            <option value="">{t("videoPlatformAuto")}</option>
            {VIDEO_PLATFORMS.map((platform) => (
              <option key={platform} value={platform}>
                {t(`platforms.${platform}`)}
              </option>
            ))}
          </SelectField>
          <div className="sm:col-span-2">
            <Field
              label={t("videoTitle")}
              hint={t("videoTitleHint")}
              name="video_title"
              maxLength={200}
              defaultValue={state.values?.video_title ?? initial?.video_title ?? ""}
              error={state.fieldErrors?.video_title}
            />
          </div>
        </div>
      </details>
      <SubmitButton className="self-start">{listId ? t("save") : t("create")}</SubmitButton>
    </form>
  );
}
