import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";

import { SourceForm } from "@/features/journal/components/admin/SourceForm";
import { getNewsSources } from "@/features/journal/queries";
import type { Locale } from "@/i18n/routing";

export default async function SourcesPage({
  params,
}: PageProps<"/[locale]/admin/journal/sources">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, format, sources] = await Promise.all([
    getTranslations("JournalAdmin"),
    getFormatter(),
    getNewsSources(),
  ]);

  return (
    <div className="flex flex-col gap-10">
      <p className="max-w-2xl text-sm leading-relaxed text-fg-muted">{t("sourcesIntro")}</p>

      {sources.length === 0 ? (
        <p className="font-serif text-h3 text-fg-muted italic">{t("noSources")}</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {sources.map((s) => (
            <li key={s.id}>
              <details className="rounded-md border border-line">
                <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 p-4">
                  <span className="font-semibold text-fg">{s.name}</span>
                  <span
                    className={
                      s.is_active
                        ? "rounded-sm bg-accent/15 px-1.5 py-0.5 text-[0.625rem] font-semibold tracking-[0.12em] text-accent uppercase"
                        : "rounded-sm bg-elevated px-1.5 py-0.5 text-[0.625rem] font-semibold tracking-[0.12em] text-fg-faint uppercase"
                    }
                  >
                    {s.is_active ? t("active") : t("inactive")}
                  </span>
                  <span className="text-xs text-fg-faint">
                    {s.terms_checked_on
                      ? t("termsCheckedShort", {
                          date: format.dateTime(new Date(s.terms_checked_on), {
                            dateStyle: "medium",
                          }),
                        })
                      : t("termsNotChecked")}
                  </span>
                  {s.last_fetched_at ? (
                    <span className="text-xs text-fg-faint">
                      ·{" "}
                      {t("lastFetched", {
                        date: format.dateTime(new Date(s.last_fetched_at), {
                          dateStyle: "short",
                          timeStyle: "short",
                        }),
                      })}
                    </span>
                  ) : null}
                </summary>
                <div className="border-t border-line p-4">
                  <SourceForm
                    sourceId={s.id}
                    initial={{
                      name: s.name,
                      homepage_url: s.homepage_url,
                      feed_url: s.feed_url ?? "",
                      language: s.language,
                      terms_url: s.terms_url ?? "",
                      terms_checked_on: s.terms_checked_on ?? "",
                      terms_notes: s.terms_notes ?? "",
                      is_active: s.is_active,
                    }}
                  />
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}

      <section className="flex flex-col gap-4">
        <h2 className="section-title border-b border-rule pb-3">{t("addSource")}</h2>
        <SourceForm />
      </section>
    </div>
  );
}
