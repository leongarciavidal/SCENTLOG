"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";

import { Field, SelectField, TextAreaField } from "@/components/ui/Field";
import { FormAlert } from "@/components/ui/FormAlert";
import { SubmitButton } from "@/components/ui/SubmitButton";
import type { FormState } from "@/lib/forms";

import { saveSource } from "../../actions";

export type SourceValues = {
  name: string;
  homepage_url: string;
  feed_url: string;
  language: string;
  terms_url: string;
  terms_checked_on: string;
  terms_notes: string;
  is_active: boolean;
};

type FieldName = Exclude<keyof SourceValues, "is_active"> | "is_active";

/** Add (no id) or edit a news source, including its terms-of-use check. */
export function SourceForm({ sourceId, initial }: { sourceId?: string; initial?: SourceValues }) {
  const t = useTranslations("JournalAdmin");
  const tf = useTranslations("Forms.errors");
  const [state, formAction] = useActionState(saveSource.bind(null, sourceId ?? null), {
    status: "idle",
  } as FormState<FieldName>);
  const value = (name: Exclude<FieldName, "is_active">) =>
    state.values?.[name] ?? initial?.[name] ?? "";
  const err = (name: FieldName) => state.fieldErrors?.[name];

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      <FormAlert state={state} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label={t("sourceName")}
          name="name"
          maxLength={80}
          required
          defaultValue={value("name")}
          error={err("name")}
        />
        <SelectField
          label={t("sourceLanguage")}
          name="language"
          defaultValue={value("language") || "en"}
        >
          {["en", "es", "fr", "it", "de"].map((l) => (
            <option key={l} value={l}>
              {l.toUpperCase()}
            </option>
          ))}
        </SelectField>
        <Field
          label={t("sourceHomepage")}
          name="homepage_url"
          type="url"
          required
          defaultValue={value("homepage_url")}
          error={err("homepage_url")}
        />
        <Field
          label={t("sourceFeed")}
          hint={t("sourceFeedHint")}
          name="feed_url"
          type="url"
          defaultValue={value("feed_url")}
          error={err("feed_url")}
        />
        <Field
          label={t("termsUrl")}
          name="terms_url"
          type="url"
          defaultValue={value("terms_url")}
          error={err("terms_url")}
        />
        <Field
          label={t("termsCheckedOn")}
          name="terms_checked_on"
          type="date"
          defaultValue={value("terms_checked_on")}
          error={err("terms_checked_on")}
        />
      </div>
      <TextAreaField
        label={t("termsNotes")}
        hint={t("termsNotesHint")}
        name="terms_notes"
        maxLength={1000}
        className="min-h-20"
        defaultValue={value("terms_notes")}
        error={err("terms_notes")}
      />
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          name="is_active"
          defaultChecked={initial?.is_active ?? false}
          className="mt-1 size-4 accent-[var(--color-accent)]"
        />
        <span className="flex flex-col gap-0.5">
          <span className="text-sm text-fg">{t("sourceActive")}</span>
          <span className="text-xs text-fg-faint">{t("sourceActiveHint")}</span>
          {err("is_active") ? (
            <span role="alert" className="text-xs text-danger">
              {tf(err("is_active")!)}
            </span>
          ) : null}
        </span>
      </label>
      <div>
        <SubmitButton size="sm">{sourceId ? t("save") : t("addSource")}</SubmitButton>
      </div>
    </form>
  );
}
