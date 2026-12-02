import { getTranslations } from "next-intl/server";

import { Container } from "@/components/ui/Container";
import { Link } from "@/i18n/navigation";

import type { getJournalHighlights } from "../queries";
import { ArticleCard } from "./ArticleCard";

/** "SCENTLOG JOURNAL" on the homepage. Hidden until something is published. */
export async function JournalHomeSection({
  locale,
  highlights,
}: {
  locale: string;
  /** Loaded by the page in parallel with its other data. */
  highlights: Awaited<ReturnType<typeof getJournalHighlights>>;
}) {
  const t = await getTranslations("Journal");
  const { featured, others } = highlights;
  if (!featured) return null;

  return (
    <section aria-labelledby="journal-title" className="border-t border-line">
      <Container className="py-10 sm:py-12">
        <div className="mb-8 flex items-end justify-between gap-6 border-b border-line pb-4">
          <div className="flex flex-col gap-4">
            <p className="eyebrow">{t("eyebrow")}</p>
            <h2 id="journal-title" className="font-serif text-h2">
              {t("homeTitle")}
            </h2>
          </div>
          <Link
            href="/journal"
            className="shrink-0 text-xs font-semibold tracking-[0.12em] text-fg-muted uppercase hover:text-accent"
          >
            {t("viewAll")} →
          </Link>
        </div>

        <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-7">
            <ArticleCard article={featured} locale={locale} variant="featured" />
          </div>
          {others.length > 0 ? (
            <ul className="flex flex-col gap-6 lg:col-span-5">
              {others.map((article) => (
                <li key={article.id} className="border-b border-line pb-6 last:border-0">
                  <ArticleCard article={article} locale={locale} variant="row" />
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </Container>
    </section>
  );
}
