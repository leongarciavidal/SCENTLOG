"use client";

import { useLocale, useTranslations } from "next-intl";
import Form from "next/form";
import { useRef } from "react";

import { buttonClasses } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { localized } from "@/lib/localized";

import {
  ACCORDS,
  CONCENTRATIONS,
  GENDERS,
  SEGMENTS,
  SORT_OPTIONS,
  type CatalogueParams,
} from "../search-params";

type Options = {
  families: { slug: string; name_en: string; name_es: string }[];
  brands: { slug: string; name: string }[];
};

const CONTROL =
  "h-10 w-full rounded-sm border border-line-strong bg-elevated px-3 text-sm text-fg hover:border-fg-faint focus:border-accent focus:outline-none";

/**
 * A plain GET form: every filter combination has its own shareable URL and the
 * page works without JavaScript. With JavaScript, changing a select submits
 * the form immediately.
 */
export function CatalogueFilters({
  params,
  options,
}: {
  params: CatalogueParams;
  options: Options;
}) {
  const t = useTranslations("Catalogue");
  const tc = useTranslations("Fragrance.concentration");
  const tf = useTranslations("Fragrance");
  const locale = useLocale();
  const formRef = useRef<HTMLFormElement>(null);
  const submit = () => formRef.current?.requestSubmit();
  const hasFilters = Boolean(
    params.q ||
    params.family ||
    params.brand ||
    params.concentration ||
    params.note ||
    params.segment ||
    params.accord ||
    params.gender,
  );

  return (
    // next/form: a GET form that navigates on the client (no full page reload).
    <Form
      ref={formRef}
      action={`/${locale}/fragrances`}
      role="search"
      className="flex flex-col gap-4"
    >
      {params.note ? <input type="hidden" name="note" value={params.note} /> : null}

      <div className="flex gap-3">
        <label className="sr-only" htmlFor="catalogue-q">
          {t("searchLabel")}
        </label>
        <input
          id="catalogue-q"
          type="search"
          name="q"
          defaultValue={params.q}
          placeholder={t("searchPlaceholder")}
          maxLength={100}
          autoComplete="off"
          className={`${CONTROL} flex-1`}
        />
        <button type="submit" className={buttonClasses("primary", "h-10")}>
          {t("search")}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <Select label={t("family")} name="family" value={params.family} onChange={submit}>
          <option value="">{t("allFamilies")}</option>
          {options.families.map((family) => (
            <option key={family.slug} value={family.slug}>
              {localized(family, "name", locale)}
            </option>
          ))}
        </Select>
        <Select
          label={t("concentration")}
          name="concentration"
          value={params.concentration}
          onChange={submit}
        >
          <option value="">{t("allConcentrations")}</option>
          {CONCENTRATIONS.map((code) => (
            <option key={code} value={code}>
              {tc(code)}
            </option>
          ))}
        </Select>
        <Select label={t("brand")} name="brand" value={params.brand} onChange={submit}>
          <option value="">{t("allBrands")}</option>
          {options.brands.map((brand) => (
            <option key={brand.slug} value={brand.slug}>
              {brand.name}
            </option>
          ))}
        </Select>
        <Select label={t("segment")} name="segment" value={params.segment} onChange={submit}>
          <option value="">{t("allSegments")}</option>
          {SEGMENTS.map((code) => (
            <option key={code} value={code}>
              {tf(`segments.${code}`)}
            </option>
          ))}
        </Select>
        <Select label={t("accord")} name="accord" value={params.accord} onChange={submit}>
          <option value="">{t("allAccords")}</option>
          {[...ACCORDS]
            .map((code) => ({ code, label: tf(`accords.${code}`) }))
            .sort((a, b) => a.label.localeCompare(b.label, locale))
            .map(({ code, label }) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
        </Select>
        <Select label={t("gender")} name="gender" value={params.gender} onChange={submit}>
          <option value="">{t("allGenders")}</option>
          {GENDERS.map((code) => (
            <option key={code} value={code}>
              {tf(`genders.${code}`)}
            </option>
          ))}
        </Select>
        <Select label={t("sort")} name="sort" value={params.sort} onChange={submit}>
          {SORT_OPTIONS.map((sort) => (
            <option key={sort} value={sort}>
              {t(`sorts.${sort}`)}
            </option>
          ))}
        </Select>
      </div>

      {hasFilters ? (
        <Link href="/fragrances" className="link-underline self-start text-xs text-fg-muted">
          {t("clear")}
        </Link>
      ) : null}
    </Form>
  );
}

function Select({
  label,
  name,
  value,
  onChange,
  children,
}: {
  label: string;
  name: string;
  value?: string;
  onChange: () => void;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="eyebrow">{label}</span>
      <select name={name} defaultValue={value ?? ""} onChange={onChange} className={CONTROL}>
        {children}
      </select>
    </label>
  );
}
