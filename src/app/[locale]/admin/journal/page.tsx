import type { Metadata } from "next";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";

import { buttonClasses } from "@/components/ui/Button";
import { NEWS_STATUSES, type NewsStatus } from "@/features/journal/categories";
import { DemoBadge, pick } from "@/features/journal/components/ArticleCard";
import { getAdminArticles, getAdminStatusCounts } from "@/features/journal/queries";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";

type Props = PageProps<"/[locale]/admin/journal">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "JournalAdmin" });
  return { title: t("title") };
}

export default async function JournalAdminPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const raw = (await searchParams).status;
  const status = NEWS_STATUSES.includes(raw as NewsStatus) ? (raw as NewsStatus) : null;
  // Pending first: it is what needs attention.
  const shown: NewsStatus | null = raw === "all" ? null : (status ?? "pending");

  const [t, tj, format, articles, counts] = await Promise.all([
    getTranslations("JournalAdmin"),
    getTranslations("Journal"),
    getFormatter(),
    getAdminArticles(shown),
    getAdminStatusCounts(),
  ]);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const filters: { value: string; label: string; count: number }[] = [
    ...NEWS_STATUSES.map((s) => ({ value: s, label: tj(`statuses.${s}`), count: counts[s] })),
    { value: "all", label: t("all"), count: total },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <ul className="flex flex-wrap gap-2">
          {filters.map((f) => {
            const active = (shown ?? "all") === f.value;
            return (
              <li key={f.value}>
                <Link
                  href={`/admin/journal?status=${f.value}`}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-sm border px-3 py-1.5 text-sm",
                    active
                      ? "border-accent text-fg"
                      : "border-line-strong text-fg-muted hover:text-fg",
                  )}
                >
                  {f.label}
                  <span className="text-xs text-fg-faint tabular-nums">{f.count}</span>
                </Link>
              </li>
            );
          })}
        </ul>
        <Link href="/admin/journal/new" className={buttonClasses("primary", undefined, "sm")}>
          {t("newArticle")}
        </Link>
      </div>

      {articles.length === 0 ? (
        <p className="py-6 font-serif text-h3 text-fg-muted italic">{t("emptyStatus")}</p>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {articles.map((a) => (
            <li
              key={a.id}
              className="flex flex-col gap-1.5 py-4 sm:flex-row sm:items-center sm:gap-6"
            >
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-faint">
                  {a.is_demo ? <DemoBadge /> : null}
                  <span className="font-semibold tracking-[0.12em] text-accent uppercase">
                    {tj(`categories.${a.category}`)}
                  </span>
                  <span>· {tj(`statuses.${a.status}`)}</span>
                  {a.is_featured ? <span>· ★ {t("featured")}</span> : null}
                  {a.source_name ? <span>· {a.source_name}</span> : null}
                  <span>· {format.dateTime(new Date(a.created_at), { dateStyle: "medium" })}</span>
                </p>
                <Link
                  href={`/admin/journal/${a.id}`}
                  className="truncate font-serif text-h3 hover:text-accent"
                >
                  {pick(a, "title", locale)}
                </Link>
              </div>
              <div className="flex shrink-0 gap-4 text-xs">
                <Link href={`/admin/journal/${a.id}`} className="link-underline text-fg-muted">
                  {t("edit")}
                </Link>
                <Link href={`/journal/${a.slug}`} className="link-underline text-fg-muted">
                  {t("preview")}
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
