"use client";

import { useTranslations } from "next-intl";
import { useOptimistic, useState, useTransition } from "react";

import { buttonClasses } from "@/components/ui/Button";
import { AnimatedHeart } from "@/features/motion/AnimatedHeart";
import { cn } from "@/lib/utils";

import { setListLike } from "../actions";

export function ListLikeButton({
  listId,
  liked,
  count,
}: {
  listId: string;
  liked: boolean;
  count: number;
}) {
  const t = useTranslations("Lists");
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
          await setListLike(listId, next);
        });
      }}
      className={cn(buttonClasses("secondary"), state.liked && "border-accent text-accent")}
    >
      <AnimatedHeart filled={state.liked} burst={burst} />
      {state.liked ? t("unlike") : t("like")} · {t("likes", { count: state.count })}
    </button>
  );
}
