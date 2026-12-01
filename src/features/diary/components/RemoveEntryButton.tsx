"use client";

import { useTranslations } from "next-intl";
import { useTransition } from "react";

import { removeDiaryEntry } from "../actions";

/** Owner-only "remove" link for a wishlist / collection card. */
export function RemoveEntryButton({ fragranceId, label }: { fragranceId: string; label: string }) {
  const t = useTranslations("Wishlist");
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      aria-label={t("removeLabel", { name: label })}
      onClick={() =>
        startTransition(async () => {
          await removeDiaryEntry(fragranceId);
        })
      }
      className="self-start text-xs text-fg-faint hover:text-danger disabled:opacity-50"
    >
      {pending ? t("removing") : t("remove")}
    </button>
  );
}
