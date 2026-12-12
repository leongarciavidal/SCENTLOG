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
  SEGMENT_FILTERS,
  SORT_OPTIONS,
} from "../catalogue-options";
import type { CatalogueParams } from "../search-params";

type Options = {
  families: { slug: string; name_en: string; name_es: string }[];
  brands: { slug: string; name: string }[];
};

/**
 * Inside one house (its brand page): the brand and segment filters are fixed,
 * and the other filters only offer values the house actually has.
 */
export type BrandScope = {
  families: string[];
  concentrations: string[];
  genders: string[];
  accords: string[];
  lines: { slug: string; name: string; count: number }[];
};

const CONTROL =
  "h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-fg hover:border-line-strong focus:border-accent focus:outline-none";

/**
 * A plain GET form: every filter combination has its own shareable URL and the
 * page works without JavaScript. With JavaScript, changing a select submits
 * the form immediately.
 */
export function CatalogueFilters({
  params,
  options,
  path = "/fragrances",
  scope,
}: {
  params: CatalogueParams;
  options: Options;
  /** Page the form submits to (without the locale). */
  path?: string;
  scope?: BrandScope;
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
    params.gender ||
    params.line ||
    params.collection,
  );
  const families = scope
    ? options.families.filter((f) => scope.families.includes(f.slug))
    : options.families;
  const concentrations = scope
    ? CONCENTRATIONS.filter((c) => scope.concentrations.includes(c))
    : CONCENTRATIONS;
  const genders = scope ? GENDERS.filter((g) => scope.genders.includes(g)) : GENDERS;

  return (
    // next/form: a GET form that navigates on the client (no full page reload).
    <Form ref={formRef} action={`/${locale}${path}`} role="search" className="flex flex-col gap-4">
      {params.note ? <input type="hidden" name="note" value={params.note} /> : null}
      {params.collection ? (
        <input type="hidden" name="collection" value={params.collection} />
      ) : null}

      <div className="flex items-center gap-2 rounded-lg border border-line-strong bg-surface p-1 pl-3 focus-within:border-accent">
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
          className="h-11 min-w-0 flex-1 bg-transparent px-1 text-body text-fg placeholder:text-fg-faint focus:outline-none sm:text-[1.0625rem]"
        />
        <button type="submit" className={buttonClasses("primary", "h-9")}>
          {t("search")}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-x-5 gap-y-4 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-8">
        {scope && scope.lines.length > 0 ? (
          <Select label={t("line")} name="line" value={params.line} onChange={submit}>
            <option value="">{t("allLines")}</option>
            {scope.lines.map((line) => (
              <option key={line.slug} value={line.slug}>
                {line.name} ({line.count})
              </option>
            ))}
          </Select>
        ) : null}
        {families.length > 1 || params.family ? (
          <Select label={t("family")} name="family" value={params.family} onChange={submit}>
            <option value="">{t("allFamilies")}</option>
            {families.map((family) => (
              <option key={family.slug} value={family.slug}>
                {localized(family, "name", locale)}
              </option>
            ))}
          </Select>
        ) : null}
        {concentrations.length > 1 || params.concentration ? (
          <Select
            label={t("concentration")}
            name="concentration"
            value={params.concentration}
            onChange={submit}
          >
            <option value="">{t("allConcentrations")}</option>
            {concentrations.map((code) => (
              <option key={code} value={code}>
                {tc(code)}
              </option>
            ))}
          </Select>
        ) : null}
        {scope ? null : (
          <>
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
              {SEGMENT_FILTERS.map((code) => (
                <option key={code} value={code}>
                  {tf(`segments.${code}`)}
                </option>
              ))}
            </Select>
          </>
        )}
        <Select label={t("accord")} name="accord" value={params.accord} onChange={submit}>
          <option value="">{t("allAccords")}</option>
          {ACCORDS.filter((code) => !scope || scope.accords.includes(code))
            .map((code) => ({ code, label: tf(`accords.${code}`) }))
            .sort((a, b) => a.label.localeCompare(b.label, locale))
            .map(({ code, label }) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
        </Select>
        {genders.length > 1 || params.gender ? (
          <Select label={t("gender")} name="gender" value={params.gender} onChange={submit}>
            <option value="">{t("allGenders")}</option>
            {genders.map((code) => (
              <option key={code} value={code}>
                {tf(`genders.${code}`)}
              </option>
            ))}
          </Select>
        ) : null}
        <Select label={t("sort")} name="sort" value={params.sort} onChange={submit}>
          {SORT_OPTIONS.map((sort) => (
            <option key={sort} value={sort}>
              {t(`sorts.${sort}`)}
            </option>
          ))}
        </Select>
      </div>

      {hasFilters ? (
        <Link href={path} className="link-underline self-start text-xs text-fg-muted">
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
