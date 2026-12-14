"use client";

import { useTranslations } from "next-intl";
import { useState, useSyncExternalStore } from "react";

import { buttonClasses } from "@/components/ui/Button";

const noSubscription = () => () => {};

/**
 * Copy the comparison's link, or hand it to the system share sheet. Nothing is
 * shared until the person presses a button.
 */
export function CompareShare({ url, title }: { url: string; title: string }) {
  const t = useTranslations("Compare");
  const [copied, setCopied] = useState(false);
  // Known only in the browser; the server render assumes "no share sheet".
  const canShare = useSyncExternalStore(
    noSubscription,
    () => typeof navigator.share === "function",
    () => false,
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      window.prompt(t("copyFallback"), url);
    }
  }

  async function share() {
    try {
      await navigator.share({ title, url });
    } catch {
      // Cancelled by the person: nothing to do.
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" onClick={copy} className={buttonClasses("secondary", undefined, "sm")}>
        {copied ? t("copied") : t("copyLink")}
      </button>
      {canShare ? (
        <button type="button" onClick={share} className={buttonClasses("ghost", undefined, "sm")}>
          {t("share")}
        </button>
      ) : null}
      <span aria-live="polite" className="sr-only">
        {copied ? t("copied") : ""}
      </span>
    </div>
  );
}
