import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { Container } from "@/components/ui/Container";
import { Pagination } from "@/components/ui/Pagination";
import { NEWS_CATEGORIES, categoryFromSlug } from "@/features/journal/categories";
import { ArticleCard } from "@/features/journal/components/ArticleCard";
import { getPublishedArticles } from "@/features/journal/queries";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { alternatesFor, openGraphFor } from "@/lib/seo";
import { cn } from "@/lib/utils";

type Props = PageProps<"/[locale]/journal">;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale } = await params;
  const sp = await searchParams;
  const category = categoryFromSlug(first(sp.category));
  const t = await getTranslations({ locale: locale as Locale, namespace: "Journal" });
  const title = category ? `${t(`categories.${category}`)} · ${t("title")}` : t("title");
  const path = category ? `/journal?category=${first(sp.category)}` : "/journal";
  return {
    title,
    description: t("description"),
    alternates: alternatesFor(locale, path),
    openGraph: openGraphFor(locale, { title, description: t("description") }),
  };
}

export default async function JournalPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const sp = await searchParams;
  const categorySlug = first(sp.category);
  const category = categoryFromSlug(categorySlug);
  const page = Math.max(1, Math.min(500, Number.parseInt(first(sp.page) ?? "1", 10) || 1));

  const [t, result] = await Promise.all([
    getTranslations("Journal"),
    getPublishedArticles({ category, page }),
  ]);

  const tabs: { slug: string | null; label: string }[] = [
    { slug: null, label: t("allNews") },
    ...NEWS_CATEGORIES.map((c) => ({ slug: c.slug, label: t(`categories.${c.value}`) })),
  ];
  const hrefFor = (slug: string | null, p = 1) => {
    const query = new URLSearchParams();
    if (slug) query.set("category", slug);
    if (p > 1) query.set("page", String(p));
    const qs = query.toString();
    return `/journal${qs ? `?${qs}` : ""}`;
  };

  const items = result.status === "ok" ? result.data.items : [];
  const [lead, ...rest] = page === 1 ? items : [null, ...items];

  return (
    <>
      <section className="border-b border-line">
        <Container className="flex flex-col gap-4 pt-10 sm:pt-12">
          <p className="eyebrow text-accent">{t("eyebrow")}</p>
          <h1 className="font-serif text-display">{t("homeTitle")}</h1>
          <nav aria-label={t("categoriesLabel")} className="-mx-4 mt-4 overflow-x-auto px-4">
            <ul className="flex gap-6 whitespace-nowrap">
              {tabs.map((tab) => {
                const active = (tab.slug ?? null) === (category ? categorySlug : null);
                return (
                  <li key={tab.slug ?? "all"}>
                    <Link
                      href={hrefFor(tab.slug)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "inline-block border-b-2 pb-3 text-xs font-semibold tracking-[0.12em] uppercase",
                        active
                          ? "border-accent text-fg"
                          : "border-transparent text-fg-faint hover:text-fg",
                      )}
                    >
                      {tab.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </Container>
      </section>

      <Container className="flex flex-col gap-12 py-10 sm:py-12">
        {result.status === "error" ? (
          <p role="alert" className="border-l border-danger pl-4 text-sm text-fg-muted">
            {t("loadError")}
          </p>
        ) : null}

        {result.status === "ok" && items.length === 0 ? (
          <p className="max-w-lg font-serif text-h3 text-fg-muted italic">{t("empty")}</p>
        ) : null}

        {lead ? <ArticleCard article={lead} locale={locale} variant="lead" /> : null}

        {rest.length > 0 ? (
          <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {rest.map((article) =>
              article ? (
                <li key={article.id}>
                  <ArticleCard article={article} locale={locale} />
                </li>
              ) : null,
            )}
          </ul>
        ) : null}

        {result.status === "ok" ? (
          <Pagination
            page={page}
            pageCount={result.data.pageCount}
            hrefForPage={(p) => hrefFor(category ? (categorySlug ?? null) : null, p)}
          />
        ) : null}
      </Container>
    </>
  );
}
