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
        "inline-flex shrink-0 items-center rounded-sm border border-line-strong px-1.5 py-px text-[0.625rem] font-semibold tracking-[0.12em] text-fg-muted uppercase",
        className,
      )}
    >
      {t("badge")}
      <span className="sr-only">: {t("hint")}</span>
    </span>
  );
}
