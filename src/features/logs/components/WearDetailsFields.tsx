"use client";

import { useTranslations } from "next-intl";

import { FEELINGS, MAX_FEELINGS, TEMPERATURE_MAX, TEMPERATURE_MIN, WEATHERS } from "../constants";

const CONTROL =
  "h-10 w-full rounded-md border border-line-strong bg-surface px-3 text-sm text-fg placeholder:text-fg-faint hover:border-fg-faint focus:border-accent focus:outline-none aria-invalid:border-danger";

/**
 * The optional details of a wear (time, weather, temperature, feelings),
 * folded away so logging stays a few-second action. Used by the log form on
 * the fragrance page and by Quick Log.
 */
export function WearDetailsFields({
  defaults,
  errors,
  open = false,
}: {
  defaults?: { worn_at?: string; weather?: string; temperature_c?: string; feelings?: string[] };
  errors?: { temperature_c?: string; feelings?: string };
  open?: boolean;
}) {
  const t = useTranslations("Logs");
  const picked = new Set(defaults?.feelings ?? []);

  return (
    <details open={open} className="group rounded-md border border-line">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2.5 text-sm text-fg-muted hover:text-fg [&::-webkit-details-marker]:hidden">
        <span>
          {t("details")} <span className="text-xs text-fg-faint">· {t("detailsHint")}</span>
        </span>
        <span aria-hidden="true" className="transition-transform group-open:rotate-45">
          +
        </span>
      </summary>
      <div className="flex flex-col gap-5 border-t border-line p-3 sm:p-4">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <label className="flex flex-col gap-2">
            <span className="eyebrow">{t("time")}</span>
            <input
              type="time"
              name="worn_at"
              defaultValue={defaults?.worn_at ?? ""}
              className={CONTROL}
            />
          </label>
          <label className="flex flex-col gap-2">
            <span className="eyebrow">{t("weather")}</span>
            <select name="weather" defaultValue={defaults?.weather ?? ""} className={CONTROL}>
              <option value="">{t("noWeather")}</option>
              {WEATHERS.map((code) => (
                <option key={code} value={code}>
                  {t(`weathers.${code}`)}
                </option>
              ))}
            </select>
          </label>
          <label className="col-span-2 flex flex-col gap-2 sm:col-span-1">
            <span className="eyebrow">{t("temperature")}</span>
            <span className="relative">
              <input
                type="number"
                name="temperature_c"
                inputMode="numeric"
                step={1}
                min={TEMPERATURE_MIN}
                max={TEMPERATURE_MAX}
                defaultValue={defaults?.temperature_c ?? ""}
                aria-invalid={errors?.temperature_c ? true : undefined}
                className={`${CONTROL} pr-9`}
              />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-fg-faint">
                °C
              </span>
            </span>
            {errors?.temperature_c ? (
              <span className="text-sm text-danger">{errors.temperature_c}</span>
            ) : null}
          </label>
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="eyebrow mb-2">
            {t("feelings")}{" "}
            <span className="font-normal text-fg-faint normal-case">
              · {t("feelingsHint", { max: MAX_FEELINGS })}
            </span>
          </legend>
          <div className="flex flex-wrap gap-1.5">
            {FEELINGS.map((code) => (
              <label
                key={code}
                className="cursor-pointer rounded-full px-3 py-1 text-xs text-fg-muted ring-1 ring-line select-none ring-inset has-[:checked]:bg-accent has-[:checked]:text-canvas has-[:checked]:ring-accent has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent"
              >
                <input
                  type="checkbox"
                  name="feelings"
                  value={code}
                  defaultChecked={picked.has(code)}
                  className="sr-only"
                />
                {t(`feelingNames.${code}`)}
              </label>
            ))}
          </div>
          {errors?.feelings ? <span className="text-sm text-danger">{errors.feelings}</span> : null}
        </fieldset>
      </div>
    </details>
  );
}
