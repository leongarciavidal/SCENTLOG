"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useId, useOptimistic, useState, useTransition } from "react";

import { cn } from "@/lib/utils";

import { rateFragrance } from "../actions";

const STAR_PATH =
  "M12 2.5l2.94 6.26 6.81.83-5.02 4.7 1.3 6.76L12 17.77l-6.03 3.28 1.3-6.76-5.02-4.7 6.81-.83L12 2.5z";

/**
 * "Your rating": half-star picker that saves on click (no form, no Save
 * button). Built from real radio inputs, so it works with the keyboard and
 * screen readers; each star has a left (x.5) and right (x.0) half.
 */
export function RatingWidget({
  fragranceId,
  initial,
}: {
  fragranceId: string;
  initial: number | null;
}) {
  const t = useTranslations("Ratings");
  const format = useFormatter();
  const groupId = useId();
  const [saved, setSaved] = useState<number | null>(initial);
  const [value, setOptimistic] = useOptimistic(saved);
  const [hover, setHover] = useState<number | null>(null);
  const [error, setError] = useState(false);
  const [pending, startTransition] = useTransition();
  const shown = hover ?? value ?? 0;

  function save(next: number | null) {
    setError(false);
    startTransition(async () => {
      setOptimistic(next);
      const result = await rateFragrance(fragranceId, next);
      if (result.ok) setSaved(next);
      else setError(true);
    });
  }

  return (
    <fieldset className="flex flex-col gap-2" aria-busy={pending}>
      <legend className="eyebrow mb-2">{t("yourRating")}</legend>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="relative flex touch-manipulation" onMouseLeave={() => setHover(null)}>
          {[1, 2, 3, 4, 5].map((star) => {
            const fill = Math.max(0, Math.min(1, shown - (star - 1)));
            return (
              <span key={star} className="relative size-9 px-0.5">
                <svg viewBox="0 0 24 24" className="size-8 text-line-strong" aria-hidden="true">
                  <path d={STAR_PATH} fill="currentColor" />
                </svg>
                <span
                  className="absolute inset-y-0 left-0.5 overflow-hidden transition-[width] duration-100"
                  style={{ width: `${fill * 32}px` }}
                  aria-hidden="true"
                >
                  <svg viewBox="0 0 24 24" className="size-8 text-accent">
                    <path d={STAR_PATH} fill="currentColor" />
                  </svg>
                </span>
                {[star - 0.5, star].map((v, half) => (
                  <label
                    key={v}
                    className={cn(
                      "absolute inset-y-0 w-1/2 cursor-pointer",
                      half === 0 ? "left-0" : "right-0",
                    )}
                    onMouseEnter={() => setHover(v)}
                  >
                    <input
                      type="radio"
                      name={`${groupId}-rating`}
                      value={v}
                      checked={value === v}
                      onChange={() => save(v)}
                      className="peer sr-only"
                      aria-label={t("starValue", { value: v })}
                    />
                    <span className="absolute inset-0 rounded-sm peer-focus-visible:outline peer-focus-visible:outline-1 peer-focus-visible:outline-accent" />
                  </label>
                ))}
              </span>
            );
          })}
        </div>
        <span className="min-w-10 text-h3 font-semibold text-fg tabular-nums" aria-live="polite">
          {value === null ? (
            <span className="font-sans text-xs font-normal text-fg-faint">{t("rateThis")}</span>
          ) : (
            format.number(value, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
          )}
        </span>
        {value !== null ? (
          <button
            type="button"
            onClick={() => save(null)}
            disabled={pending}
            className="link-underline text-xs text-fg-muted"
          >
            {t("remove")}
          </button>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-xs text-danger">
          {t("saveError")}
        </p>
      ) : null}
    </fieldset>
  );
}
