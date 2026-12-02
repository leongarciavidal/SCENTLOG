"use client";

import { useLocale, useTranslations } from "next-intl";
import { useActionState } from "react";

import { Field, SelectField, TextAreaField } from "@/components/ui/Field";
import { FormAlert } from "@/components/ui/FormAlert";
import { SubmitButton } from "@/components/ui/SubmitButton";
import type { FormState } from "@/lib/forms";

import { saveArticle } from "../../actions";
import { NEWS_CATEGORIES } from "../../categories";

export type ArticleEditorValues = {
  slug: string;
  category: string;
  title_es: string;
  title_en: string;
  excerpt_es: string;
  excerpt_en: string;
  body_es: string;
  body_en: string;
  source_name: string;
  source_url: string;
  fragrances: string;
  brands: string;
};

type FieldName = keyof ArticleEditorValues;

/** Create (no id) or edit a Journal story, in both languages side by side. */
export function ArticleEditor({
  articleId,
  initial,
  justCreated = false,
}: {
  articleId: string | null;
  initial?: ArticleEditorValues;
  justCreated?: boolean;
}) {
  const t = useTranslations("JournalAdmin");
  const tj = useTranslations("Journal");
  const locale = useLocale();
  const [state, formAction] = useActionState(
    saveArticle.bind(null, locale, articleId),
    (justCreated
      ? { status: "success", success: "articleSaved" }
      : { status: "idle" }) as FormState<FieldName>,
  );
  const value = (name: FieldName) => state.values?.[name] ?? initial?.[name] ?? "";
  const err = (name: FieldName) => state.fieldErrors?.[name];

  const language = (lang: "es" | "en") => (
    <fieldset className="flex flex-col gap-5 rounded-md border border-line p-4 sm:p-5">
      <legend className="px-1 text-xs font-semibold tracking-[0.12em] text-fg-muted uppercase">
        {t(lang === "es" ? "spanish" : "english")}
      </legend>
      <Field
        label={t("titleLabel")}
        name={`title_${lang}`}
        maxLength={200}
        defaultValue={value(`title_${lang}`)}
        error={err(`title_${lang}`)}
      />
      <TextAreaField
        label={t("excerptLabel")}
        hint={t("excerptHint")}
        name={`excerpt_${lang}`}
        maxLength={400}
        className="min-h-20"
        defaultValue={value(`excerpt_${lang}`)}
        error={err(`excerpt_${lang}`)}
      />
      <TextAreaField
        label={t("bodyLabel")}
        hint={t("bodyHint")}
        name={`body_${lang}`}
        maxLength={20000}
        className="min-h-72"
        defaultValue={value(`body_${lang}`)}
        error={err(`body_${lang}`)}
      />
    </fieldset>
  );

  return (
    <form action={formAction} className="flex flex-col gap-7" noValidate>
      <FormAlert state={state} />
      <div className="grid gap-5 sm:grid-cols-2">
        <SelectField
          label={t("categoryLabel")}
          name="category"
          defaultValue={value("category") || "new_releases"}
          error={err("category")}
        >
          {NEWS_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {tj(`categories.${c.value}`)}
            </option>
          ))}
        </SelectField>
        <Field
          label={t("slugLabel")}
          hint={t("slugHint")}
          name="slug"
          maxLength={120}
          defaultValue={value("slug")}
          error={err("slug")}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {language("es")}
        {language("en")}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label={t("sourceNameLabel")}
          name="source_name"
          maxLength={120}
          defaultValue={value("source_name")}
          error={err("source_name")}
        />
        <Field
          label={t("sourceUrlLabel")}
          name="source_url"
          type="url"
          inputMode="url"
          defaultValue={value("source_url")}
          error={err("source_url")}
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <TextAreaField
          label={t("fragrancesLabel")}
          hint={t("linksHint")}
          name="fragrances"
          className="min-h-20 font-mono text-xs"
          defaultValue={value("fragrances")}
          error={err("fragrances")}
        />
        <TextAreaField
          label={t("brandsLabel")}
          hint={t("linksHint")}
          name="brands"
          className="min-h-20 font-mono text-xs"
          defaultValue={value("brands")}
          error={err("brands")}
        />
      </div>

      <div>
        <SubmitButton>{articleId ? t("save") : t("create")}</SubmitButton>
      </div>
    </form>
  );
}
