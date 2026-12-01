"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { DropdownDetails } from "@/components/layout/DropdownDetails";
import { Link } from "@/i18n/navigation";

const ITEM =
  "block w-full rounded-sm px-3 py-2 text-left text-sm text-fg-muted hover:bg-elevated hover:text-fg";

/** "⋯" menu in the profile header: share link, and owner shortcuts. */
export function ProfileOptions({ username, isOwn }: { username: string; isOwn: boolean }) {
  const t = useTranslations("Profile");
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/${username}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <DropdownDetails className="relative">
      <summary
        aria-label={t("options")}
        className="flex h-8 w-9 cursor-pointer list-none items-center justify-center rounded-sm border border-line-strong bg-elevated text-fg-muted hover:text-fg [&::-webkit-details-marker]:hidden"
      >
        <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true" fill="currentColor">
          <circle cx="3" cy="8" r="1.4" />
          <circle cx="8" cy="8" r="1.4" />
          <circle cx="13" cy="8" r="1.4" />
        </svg>
      </summary>
      <div className="absolute right-0 z-30 mt-2 w-56 rounded-md border border-line bg-surface p-1.5 shadow-xl shadow-black/40">
        <button type="button" onClick={copyLink} className={ITEM}>
          <span aria-live="polite">{copied ? t("linkCopied") : t("copyLink")}</span>
        </button>
        {isOwn ? (
          <>
            <Link href="/settings/favorites" className={ITEM}>
              {t("editTopFour")}
            </Link>
            <Link href="/settings/profile" className={ITEM}>
              {t("settings")}
            </Link>
            <a href="/api/account/export" download className={ITEM}>
              {t("exportData")}
            </a>
          </>
        ) : null}
      </div>
    </DropdownDetails>
  );
}
