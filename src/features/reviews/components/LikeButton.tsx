"use client";

import { useTranslations } from "next-intl";
import { useOptimistic, useState, useTransition } from "react";

import { Link } from "@/i18n/navigation";
import { AnimatedHeart } from "@/features/motion/AnimatedHeart";
import { cn } from "@/lib/utils";

import { setReviewLike } from "../actions";

/**
 * Like toggle with an optimistic update: the heart changes instantly and the
 * server confirms in the background (it reverts if the request fails).
 */
export function LikeButton({
  reviewId,
  liked,
  count,
  mode,
}: {
  reviewId: string;
  liked: boolean;
  count: number;
  /** "interactive" for other users' reviews, "readonly" for your own, "signin" for visitors. */
  mode: "interactive" | "readonly" | "signin";
}) {
  const t = useTranslations("Reviews");
  const [pending, startTransition] = useTransition();
  const [state, setOptimistic] = useOptimistic({ liked, count });
  const [burst, setBurst] = useState(0);
  const label = t("likes", { count: state.count });

  if (mode !== "interactive") {
    const content = (
      <>
        <AnimatedHeart filled={false} />
        <span className="tabular-nums">{label}</span>
      </>
    );
    return mode === "signin" ? (
      <Link
        href="/login"
        className="relative z-10 inline-flex items-center gap-2 text-xs text-fg-faint hover:text-fg"
      >
        {content}
      </Link>
    ) : (
      <span className="inline-flex items-center gap-2 text-xs text-fg-faint">{content}</span>
    );
  }

  return (
    <button
      type="button"
      aria-pressed={state.liked}
      aria-label={`${state.liked ? t("unlike") : t("like")} · ${label}`}
      disabled={pending}
      onClick={() => {
        const next = !state.liked;
        if (next) setBurst((n) => n + 1);
        startTransition(async () => {
          setOptimistic({ liked: next, count: state.count + (next ? 1 : -1) });
          await setReviewLike(reviewId, next);
        });
      }}
      className={cn(
        "press relative z-10 inline-flex items-center gap-2 text-xs",
        state.liked ? "text-accent" : "text-fg-faint hover:text-fg",
      )}
    >
      <AnimatedHeart filled={state.liked} burst={burst} />
      <span key={state.count} className={cn("tabular-nums", burst > 0 && "tick")}>
        {label}
      </span>
    </button>
  );
}
