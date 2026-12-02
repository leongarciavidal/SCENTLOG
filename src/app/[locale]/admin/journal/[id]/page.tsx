import { notFound } from "next/navigation";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { z } from "zod";

import { Button } from "@/components/ui/Button";
import { deleteArticle, setArticleFeatured } from "@/features/journal/actions";
import { DemoBadge, pick } from "@/features/journal/components/ArticleCard";
import { ArticleEditor } from "@/features/journal/components/admin/ArticleEditor";
import { StatusActions } from "@/features/journal/components/admin/StatusActions";
import { getAdminArticle } from "@/features/journal/queries";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

type Props = PageProps<"/[locale]/admin/journal/[id]">;

export default async function EditArticlePage({ params, searchParams }: Props) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);
  if (!z.uuid().safeParse(id).success) notFound();
  const article = await getAdminArticle(id);
  if (!article) notFound();
  const justCreated = (await searchParams).saved === "1";

  const [t, tj, format] = await Promise.all([
    getTranslations("JournalAdmin"),
    getTranslations("Journal"),
    getFormatter(),
  ]);
  const fragrances = article.fragrances.map((l) => l.fragrance).filter((f) => f !== null);
  const brands = article.brands.map((l) => l.brand).filter((b) => b !== null);

  return (
    <div className="flex flex-col gap-8">
      <Link href="/admin/journal" className="text-xs text-fg-faint hover:text-fg">
        ← {t("backToList")}
      </Link>

      <section className="flex flex-col gap-4 rounded-md border border-line bg-surface p-4 sm:p-5">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-faint">
          {article.is_demo ? <DemoBadge /> : null}
          <span>
            {t("status")}: <strong className="text-fg">{tj(`statuses.${article.status}`)}</strong>
          </span>
          {article.reviewed_at ? (
            <span>
              {t("reviewedOn", {
                date: format.dateTime(new Date(article.reviewed_at), {
                  dateStyle: "medium",
                  timeStyle: "short",
                }),
              })}
            </span>
          ) : null}
          {article.ai_assisted ? <span>· {t("aiAssisted")}</span> : null}
        </p>
        <h2 className="font-serif text-h2">{pick(article, "title", locale)}</h2>
        <div className="flex flex-wrap items-start gap-2">
          <StatusActions articleId={article.id} status={article.status} />
          <Link
            href={`/journal/${article.slug}`}
            className="inline-flex h-8 items-center rounded-sm border border-line-strong px-3 text-sm text-fg-muted hover:text-fg"
          >
            {t("preview")} ↗
          </Link>
          {article.status === "published" ? (
            <form action={setArticleFeatured.bind(null, article.id, !article.is_featured)}>
              <Button type="submit" size="sm" variant="secondary">
                {article.is_featured ? t("unfeature") : t("feature")}
              </Button>
            </form>
          ) : null}
        </div>
        <p className="text-xs text-fg-faint">{t("workflowHint")}</p>
      </section>

      <ArticleEditor
        articleId={article.id}
        justCreated={justCreated}
        initial={{
          slug: article.slug,
          category: article.category,
          title_es: article.title_es ?? "",
          title_en: article.title_en ?? "",
          excerpt_es: article.excerpt_es ?? "",
          excerpt_en: article.excerpt_en ?? "",
          body_es: article.body_es ?? "",
          body_en: article.body_en ?? "",
          source_name: article.source_name ?? "",
          source_url: article.source_url ?? "",
          fragrances: fragrances.map((f) => f.slug).join("\n"),
          brands: brands.map((b) => b.slug).join("\n"),
        }}
      />

      <details className="rounded-md border border-danger/40 p-4">
        <summary className="cursor-pointer text-sm text-fg-muted">{t("dangerZone")}</summary>
        <form
          action={deleteArticle.bind(null, locale, article.id)}
          className="mt-4 flex flex-col items-start gap-3"
        >
          <p className="text-sm text-fg-muted">{t("deleteHint")}</p>
          <Button type="submit" size="sm" variant="secondary">
            {t("delete")}
          </Button>
        </form>
      </details>
    </div>
  );
}
