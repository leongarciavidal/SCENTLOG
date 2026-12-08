"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { cn } from "@/lib/utils";

const BUTTON =
  "inline-flex h-10 items-center gap-2 rounded-sm border border-line-strong px-4 text-xs font-semibold tracking-[0.08em] text-fg-muted uppercase transition-colors hover:border-fg hover:text-fg";

/**
 * "Copy link" and, where the device offers it, the native share sheet.
 * The link has no language prefix (/lists/<id>), so each visitor lands on the
 * list in their own language.
 */
export function ShareList({
  listId,
  title,
  showUrl = false,
  path,
  className,
}: {
  listId: string;
  /** Page to share, without language prefix. Defaults to the list page. */
  path?: string;
  title: string;
  /** Also show the link as text (in the editor), so it can be selected by hand. */
  showUrl?: boolean;
  className?: string;
}) {
  const t = useTranslations("Lists");
  // The address and share support are only known in the browser.
  const origin = useSyncExternalStore(
    noSubscribe,
    () => window.location.origin,
    () => "",
  );
  const canShare = useSyncExternalStore(noSubscribe, supportsShare, () => false);
  const url = `${origin}${path ?? `/lists/${listId}`}`;
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const flash = (next: "copied" | "failed") => {
    setStatus(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus("idle"), 2500);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      flash("copied");
    } catch {
      flash("failed");
    }
  };

  const share = async () => {
    try {
      await navigator.share({ title, url });
    } catch {
      // Closing the share sheet is not an error worth showing.
    }
  };

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {showUrl ? (
        <input
          readOnly
          value={url}
          aria-label={t("shareLink")}
          onFocus={(e) => e.currentTarget.select()}
          className="h-10 w-full truncate rounded-sm border border-line bg-surface px-3 font-mono text-xs text-fg-muted focus:border-accent focus:outline-none"
        />
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={copy} className={BUTTON}>
          <LinkIcon />
          {t("copyLink")}
        </button>
        {canShare ? (
          <button type="button" onClick={share} className={BUTTON}>
            <ShareIcon />
            {t("share")}
          </button>
        ) : null}
        <span role="status" aria-live="polite" className="text-xs text-accent">
          {status === "copied" ? t("linkCopied") : status === "failed" ? t("copyFailed") : ""}
        </span>
      </div>
    </div>
  );
}

const noSubscribe = () => () => {};
function supportsShare() {
  return typeof navigator.share === "function";
}

function LinkIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="size-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <path
        d="M6.5 9.5l3-3M7 4.5l1.2-1.2a2.5 2.5 0 013.5 3.5L10.5 8M9 11.5l-1.2 1.2a2.5 2.5 0 01-3.5-3.5L5.5 8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ShareIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="size-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <path d="M8 10V2.5M5 5l3-3 3 3M3.5 8v5.5h9V8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
