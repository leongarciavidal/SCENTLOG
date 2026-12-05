import { getTranslations } from "next-intl/server";

import { cn } from "@/lib/utils";

/**
 * Visible label for content from SCENTLOG's example accounts, so their
 * reviews, ratings and lists are never taken for opinions of real people.
 */
export async function DemoBadge({ className }: { className?: string }) {
  const t = await getTranslations("Demo");
  return (
    <span
      title={t("hint")}
      className={cn(
        "inline-flex shrink-0 items-center text-[0.625rem] tracking-[0.08em] text-fg-faint lowercase",
        className,
      )}
    >
      {t("badge")}
      <span className="sr-only">: {t("hint")}</span>
    </span>
  );
}
