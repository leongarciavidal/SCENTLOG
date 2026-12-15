"use client";

import { useTranslations } from "next-intl";

/**
 * "Loading…" for screen readers. A client component on purpose: a loading
 * boundary has no locale of its own, and asking for it on the server would
 * read the request headers and stop cached pages from being cached.
 */
export function LoadingLabel() {
  const t = useTranslations("Common");
  return <span className="sr-only">{t("loading")}</span>;
}
