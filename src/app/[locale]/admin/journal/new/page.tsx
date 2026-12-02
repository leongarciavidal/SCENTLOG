import { getTranslations, setRequestLocale } from "next-intl/server";

import { ArticleEditor } from "@/features/journal/components/admin/ArticleEditor";
import type { Locale } from "@/i18n/routing";

export default async function NewArticlePage({ params }: PageProps<"/[locale]/admin/journal/new">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations("JournalAdmin");
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h2 className="font-serif text-h2">{t("newArticle")}</h2>
        <p className="max-w-2xl text-sm text-fg-muted">{t("newArticleHint")}</p>
      </div>
      <ArticleEditor articleId={null} />
    </div>
  );
}
