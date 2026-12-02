"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

import { requestReviewTranslation, type TranslationResponse } from "../actions";

export type StoredTranslation = { target_language: string; translated_body: string | null };

// One request per (review, language) per page, however many times it appears.
const inFlight = new Map<string, Promise<TranslationResponse>>();

function fetchTranslation(
  reviewId: string,
  locale: string,
  attempt = 0,
): Promise<TranslationResponse> {
  const key = `${reviewId}:${locale}`;
  const existing = inFlight.get(key);
  if (existing && attempt === 0) return existing;
  const promise = requestReviewTranslation(reviewId, locale).then(async (result) => {
    // Another visitor's request is translating it: check back shortly.
    if (result.status === "pending" && attempt < 4) {
      await new Promise((r) => setTimeout(r, 2500 * (attempt + 1)));
      return fetchTranslation(reviewId, locale, attempt + 1);
    }
    return result;
  });
  inFlight.set(key, promise);
  return promise;
}

/**
 * A review's text in the reader's language (the next-intl locale).
 *
 * - Stored translation for this language → shown at once, with a discreet
 *   "Translated automatically · See original" toggle.
 * - Original already in this language → shown as is, nothing requested.
 * - Otherwise → the original is shown, a translation is requested in the
 *   background (created once, stored, reused by everyone) and swapped in
 *   when ready. If it fails, the original simply stays.
 *
 * `inline`: text only (for excerpts inside links, e.g. the activity feed).
 */
export function ReviewText({
  reviewId,
  body,
  language,
  translations,
  className,
  inline = false,
}: {
  reviewId: string;
  body: string;
  language: string | null;
  translations: StoredTranslation[] | null | undefined;
  className?: string;
  inline?: boolean;
}) {
  const locale = useLocale();
  const t = useTranslations("ReviewTranslation");
  const stored = translations?.find((tr) => tr.target_language === locale)?.translated_body ?? null;
  const [fetched, setFetched] = useState<{ locale: string; text: string } | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);

  const translated = stored ?? (fetched?.locale === locale ? fetched.text : null);
  const needsRequest = !translated && language !== locale;

  useEffect(() => {
    if (!needsRequest) return;
    let active = true;
    fetchTranslation(reviewId, locale).then((result) => {
      if (active && result.status === "done") setFetched({ locale, text: result.text });
    });
    return () => {
      active = false;
    };
  }, [needsRequest, reviewId, locale]);

  const text = translated && !showOriginal ? translated : body;
  if (inline) return <>{text}</>;

  return (
    <>
      <p
        className={className}
        lang={translated && !showOriginal ? locale : (language ?? undefined)}
      >
        {text}
      </p>
      {translated ? (
        <p className="-mt-1 text-[0.6875rem] text-fg-faint">
          {showOriginal ? t("original") : t("translated")} ·{" "}
          <button
            type="button"
            onClick={() => setShowOriginal((v) => !v)}
            className={cn("underline decoration-line-strong underline-offset-2 hover:text-fg")}
          >
            {showOriginal ? t("seeTranslation") : t("seeOriginal")}
          </button>
        </p>
      ) : null}
    </>
  );
}
