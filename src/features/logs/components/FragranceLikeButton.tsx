"use client";

import { useTranslations } from "next-intl";
import { useOptimistic, useState, useTransition } from "react";

import { buttonClasses } from "@/components/ui/Button";
import { AnimatedHeart } from "@/features/motion/AnimatedHeart";
import { cn } from "@/lib/utils";

import { setFragranceLike } from "../actions";

export function HeartIcon({ filled, className }: { filled: boolean; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn("size-4", className)}
      aria-hidden="true"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <path d="M12 20.5s-7.5-4.6-7.5-10.1A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 7.5 2.8c0 5.5-7.5 10.1-7.5 10.1z" />
    </svg>
  );
}

export function FragranceLikeButton({
  fragranceId,
  liked,
  count,
}: {
  fragranceId: string;
  liked: boolean;
  count: number;
}) {
  const t = useTranslations("Logs");
  const [pending, startTransition] = useTransition();
  const [state, setOptimistic] = useOptimistic({ liked, count });
  const [burst, setBurst] = useState(0);
  return (
    <button
      type="button"
      aria-pressed={state.liked}
      disabled={pending}
      onClick={() => {
        const next = !state.liked;
        if (next) setBurst((n) => n + 1);
        startTransition(async () => {
          setOptimistic({ liked: next, count: state.count + (next ? 1 : -1) });
          await setFragranceLike(fragranceId, next);
        });
      }}
      className={cn(
        buttonClasses("secondary", undefined, "sm"),
        state.liked && "border-accent text-accent",
      )}
    >
      <AnimatedHeart filled={state.liked} burst={burst} />
      {state.liked ? t("liked") : t("like")}
      <span key={state.count} className={cn("text-fg-faint tabular-nums", burst > 0 && "tick")}>
        {state.count}
      </span>
    </button>
  );
}
