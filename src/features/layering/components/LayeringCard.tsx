import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import type { LayeringData } from "../queries";
import { CompositionBar } from "./CompositionBar";

export async function LayeringCard({
  layering,
  showAuthor = true,
  className,
}: {
  layering: LayeringData;
  showAuthor?: boolean;
  className?: string;
}) {
  const t = await getTranslations("Layering");
  const author = layering.author.display_name || layering.author.username;
  const parts = layering.items.map((item) => ({
    key: item.fragrance.id,
    label: `${item.fragrance.brand.name} ${item.fragrance.name}`,
    percentage: item.percentage,
  }));
  return (
    <article
      className={cn(
        "group relative flex flex-col gap-5 rounded-md border border-line bg-surface p-5 transition-colors hover:border-line-strong",
        className,
      )}
    >
      <div className="flex flex-col gap-1.5">
        <h3 className="text-h3 leading-snug">
          <Link
            href={`/layering/${layering.id}`}
            className="group-hover:text-accent after:absolute after:inset-0"
          >
            {layering.title}
          </Link>
        </h3>
        <p className="folio flex flex-wrap items-center gap-x-2">
          {showAuthor ? <span>{t("by", { name: author })}</span> : null}
          {showAuthor ? <span aria-hidden="true">·</span> : null}
          <span>{t("likes", { count: layering.like_count })}</span>
          {!layering.is_public ? (
            <span className="border border-line-strong px-1.5 py-0.5 text-[0.625rem] tracking-[0.08em] uppercase">
              {t("private")}
            </span>
          ) : null}
        </p>
      </div>
      <CompositionBar parts={parts} label={t("composition")} legend />
    </article>
  );
}
