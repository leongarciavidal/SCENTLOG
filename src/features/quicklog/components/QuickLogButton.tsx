"use client";

import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import { openQuickLog } from "../open";

/**
 * "+ Log" trigger. Signed-out visitors are sent to sign in instead.
 *   header – compact pill in the site header (every page)
 *   hero   – larger call to action on the home page
 */
export function QuickLogButton({
  signedIn,
  variant = "header",
  className,
}: {
  signedIn: boolean;
  variant?: "header" | "hero";
  className?: string;
}) {
  const t = useTranslations("QuickLog");
  const classes = cn(
    "group/log press relative inline-flex shrink-0 items-center gap-1.5 overflow-hidden rounded-full font-semibold whitespace-nowrap",
    "bg-accent text-canvas shadow-[0_1px_0_rgb(255_255_255/0.18)_inset] hover:bg-accent-hover active:translate-y-px",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
    variant === "header"
      ? "size-8 justify-center text-[0.8125rem] sm:w-auto sm:px-3 lg:w-8 lg:px-0 xl:w-auto xl:px-3"
      : "h-11 px-5 text-sm",
    className,
  );
  const content = (
    <>
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className={cn(
          "transition-transform duration-300 ease-[var(--ease-spring)] group-hover/log:rotate-90",
          variant === "header" ? "size-3.5" : "size-4",
        )}
      >
        <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      <span
        className={
          variant === "header" ? "sr-only sm:not-sr-only lg:sr-only xl:not-sr-only" : undefined
        }
      >
        {variant === "header" ? t("log") : t("logPerfume")}
      </span>
      {variant === "hero" ? (
        <kbd className="ml-1 hidden rounded border border-canvas/30 px-1.5 text-[0.6875rem] font-medium text-canvas/80 sm:inline">
          L
        </kbd>
      ) : null}
    </>
  );

  if (!signedIn) {
    return (
      <Link href="/login" className={classes} title={t("signInToLog")}>
        {content}
      </Link>
    );
  }
  return (
    <button
      type="button"
      onClick={openQuickLog}
      aria-haspopup="dialog"
      aria-keyshortcuts="L"
      title={t("shortcutTitle")}
      className={classes}
    >
      {content}
    </button>
  );
}
