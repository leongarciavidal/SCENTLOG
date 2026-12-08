"use client";

import { useTranslations } from "next-intl";
import { useOptimistic, useState, useTransition } from "react";

import { buttonClasses } from "@/components/ui/Button";
import { AnimatedHeart } from "@/features/motion/AnimatedHeart";
import { cn } from "@/lib/utils";

import { setLayeringLike, setLayeringSave } from "../actions";

/** Like and save buttons with optimistic counts. */
export function LayeringActions({
  layeringId,
  liked,
  saved,
  likeCount,
  saveCount,
}: {
  layeringId: string;
  liked: boolean;
  saved: boolean;
  likeCount: number;
  saveCount: number;
}) {
  const t = useTranslations("Layering");
  const [pending, startTransition] = useTransition();
  const [state, setOptimistic] = useOptimistic({ liked, saved, likeCount, saveCount });
  const [burst, setBurst] = useState(0);

  const toggleLike = () => {
    const next = !state.liked;
    if (next) setBurst((n) => n + 1);
    startTransition(async () => {
      setOptimistic({ ...state, liked: next, likeCount: state.likeCount + (next ? 1 : -1) });
      await setLayeringLike(layeringId, next);
    });
  };
  const toggleSave = () => {
    const next = !state.saved;
    startTransition(async () => {
      setOptimistic({ ...state, saved: next, saveCount: state.saveCount + (next ? 1 : -1) });
      await setLayeringSave(layeringId, next);
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        aria-pressed={state.liked}
        disabled={pending}
        onClick={toggleLike}
        className={cn(buttonClasses("secondary"), state.liked && "border-accent text-accent")}
      >
        <AnimatedHeart filled={state.liked} burst={burst} />
        {state.liked ? t("unlike") : t("like")} · {state.likeCount}
      </button>
      <button
        type="button"
        aria-pressed={state.saved}
        disabled={pending}
        onClick={toggleSave}
        className={cn(buttonClasses("secondary"), state.saved && "border-accent text-accent")}
      >
        <BookmarkIcon filled={state.saved} />
        {state.saved ? t("savedAction") : t("saveAction")} · {state.saveCount}
      </button>
    </div>
  );
}

function BookmarkIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="size-4"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <path d="M4 2.5h8v11l-4-2.75-4 2.75z" strokeLinejoin="round" />
    </svg>
  );
}
