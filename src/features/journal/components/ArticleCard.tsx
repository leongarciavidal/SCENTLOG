import { getFormatter, getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import type { NewsCategory } from "../categories";
import type { ArticleCardData } from "../queries";

/** Muted tones per category (slate base, faint tint) for the typographic covers. */
const CATEGORY_TONES: Record<NewsCategory, string> = {
  new_releases: "#2a2520",
  industry: "#1f2829",
  trends: "#28222a",
  niche: "#232823",
  ingredients: "#29281f",
  events: "#25252a",
};

/** The text for the active language, falling back to the other one. */
export function pick(
  row: Record<string, unknown>,
  key: "title" | "excerpt" | "body",
  locale: string,
): string {
  const es = row[`${key}_es`] as string | null | undefined;
  const en = row[`${key}_en`] as string | null | undefined;
  return (locale === "es" ? (es ?? en) : (en ?? es)) ?? "";
}

/**
 * Typographic cover composed from the story itself — never a source photo
 * (those are usually copyrighted).
 */
export function JournalCover({
  title,
  categoryLabel,
  category,
  size = "default",
  className,
}: {
  title: string;
  categoryLabel: string;
  category: NewsCategory;
  /** "small": thumbnail for list rows (category and wordmark only). */
  size?: "default" | "large" | "small";
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      style={{ backgroundColor: CATEGORY_TONES[category] }}
      className={cn(
        "relative flex aspect-[16/10] flex-col justify-between overflow-hidden rounded-md p-4 ring-1 ring-line transition-shadow duration-150 ring-inset group-hover:ring-2 group-hover:ring-accent",
        size === "large" && "sm:p-7",
        size === "small" && "aspect-square p-2.5",
        className,
      )}
    >
      <span className="text-[0.625rem] font-semibold tracking-[0.18em] text-accent uppercase">
        {categoryLabel}
      </span>
      {size === "small" ? null : (
        <span
          className={cn(
            "line-clamp-4 font-serif leading-tight text-fg/90",
            size === "large" ? "text-h3 sm:text-h1" : "text-base sm:text-h3",
          )}
        >
          {title}
        </span>
      )}
      <span className="text-[0.5625rem] font-semibold tracking-[0.22em] text-fg-faint uppercase">
        Scentlog Journal
      </span>
    </div>
  );
}

export function DemoBadge() {
  return (
    <span className="rounded-sm bg-danger/20 px-1.5 py-0.5 text-[0.625rem] font-semibold tracking-[0.14em] text-fg uppercase">
      Demo
    </span>
  );
}

export async function ArticleCard({
  article,
  locale,
  variant = "default",
}: {
  article: ArticleCardData;
  locale: string;
  /** "lead": cover and text side by side on wide screens (top of /journal). */
  variant?: "default" | "featured" | "row" | "lead";
}) {
  const [t, format] = await Promise.all([getTranslations("Journal"), getFormatter()]);
  const title = pick(article, "title", locale);
  const excerpt = pick(article, "excerpt", locale);
  const categoryLabel = t(`categories.${article.category}`);
  const date = article.published_at
    ? format.dateTime(new Date(article.published_at), { dateStyle: "medium" })
    : null;

  const meta = (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-faint">
      {article.is_demo ? <DemoBadge /> : null}
      <span className="font-semibold tracking-[0.12em] text-accent uppercase">{categoryLabel}</span>
      {date ? <span>· {date}</span> : null}
      {article.source_name ? <span>· {article.source_name}</span> : null}
    </p>
  );

  if (variant === "row") {
    return (
      <Link href={`/journal/${article.slug}`} className="group flex gap-4">
        <JournalCover
          title={title}
          categoryLabel={categoryLabel}
          category={article.category}
          size="small"
          className="w-20 shrink-0 sm:w-24"
        />
        <div className="flex min-w-0 flex-col gap-1.5">
          {meta}
          <h3 className="line-clamp-3 font-serif text-base leading-snug group-hover:text-accent sm:text-h3">
            {title}
          </h3>
        </div>
      </Link>
    );
  }

  if (variant === "lead") {
    return (
      <Link
        href={`/journal/${article.slug}`}
        className="group grid gap-4 lg:grid-cols-12 lg:items-center lg:gap-10"
      >
        <JournalCover
          title={title}
          categoryLabel={categoryLabel}
          category={article.category}
          size="large"
          className="lg:col-span-7"
        />
        <div className="flex flex-col gap-3 lg:col-span-5">
          {meta}
          <h2 className="font-serif text-h2 leading-snug group-hover:text-accent">{title}</h2>
          {excerpt ? (
            <p className="line-clamp-5 text-sm leading-relaxed text-fg-muted">{excerpt}</p>
          ) : null}
        </div>
      </Link>
    );
  }

  const featured = variant === "featured";
  return (
    <Link href={`/journal/${article.slug}`} className="group flex flex-col gap-3">
      <JournalCover
        title={title}
        categoryLabel={categoryLabel}
        category={article.category}
        size={featured ? "large" : "default"}
      />
      {meta}
      <h3
        className={cn(
          "font-serif leading-snug group-hover:text-accent",
          featured ? "text-h2" : "text-h3",
        )}
      >
        {title}
      </h3>
      {excerpt ? (
        <p
          className={cn(
            "text-sm leading-relaxed text-fg-muted",
            featured ? "line-clamp-4" : "line-clamp-3",
          )}
        >
          {excerpt}
        </p>
      ) : null}
    </Link>
  );
}
