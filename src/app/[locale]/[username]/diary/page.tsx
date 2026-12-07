import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { z } from "zod";

import { Container } from "@/components/ui/Container";
import { Pagination } from "@/components/ui/Pagination";
import { getCurrentUser } from "@/features/auth/session";
import { LogItem } from "@/features/logs/components/LogItem";
import { getUserLogs, type DiaryLog } from "@/features/logs/queries";
import { ProfileEmpty } from "@/features/profiles/components/ProfileSection";
import { loadProfile } from "@/features/profiles/load";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

type Props = PageProps<"/[locale]/[username]/diary">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, username } = await params;
  const profile = await loadProfile(username);
  if (!profile) return {};
  const t = await getTranslations({ locale: locale as Locale, namespace: "Logs" });
  return { title: t("metaTitle", { name: profile.display_name || profile.username }) };
}

/** Groups logs (already newest first) by calendar month. */
function byMonth(logs: DiaryLog[]) {
  const groups: { key: string; logs: DiaryLog[] }[] = [];
  for (const log of logs) {
    const key = log.worn_on.slice(0, 7);
    const last = groups.at(-1);
    if (last?.key === key) last.logs.push(log);
    else groups.push({ key, logs: [log] });
  }
  return groups;
}

export default async function DiaryPage({ params, searchParams }: Props) {
  const { locale, username } = await params;
  setRequestLocale(locale as Locale);
  const profile = await loadProfile(username);
  if (!profile) notFound();

  const raw = await searchParams;
  const page = z.coerce
    .number()
    .int()
    .min(1)
    .max(1000)
    .catch(1)
    .parse(Array.isArray(raw.page) ? raw.page[0] : (raw.page ?? 1));

  const [t, format, viewer, logs] = await Promise.all([
    getTranslations("Logs"),
    getFormatter(),
    getCurrentUser(),
    getUserLogs(profile.id, { page }),
  ]);
  const isOwn = viewer?.id === profile.id;
  const today = new Date().toISOString().slice(0, 10);

  return (
    <Container className="py-10">
      <div className="flex max-w-4xl flex-col gap-8">
        <div className="flex flex-col gap-2 border-b border-rule pb-5">
          <h2 className="section-title">{t("count", { count: logs.total })}</h2>
          <p className="text-xs text-fg-faint">{t("explain")}</p>
        </div>
        {logs.items.length === 0 ? (
          <div className="flex flex-col items-start gap-3">
            <ProfileEmpty>{isOwn ? t("emptyOwn") : t("empty")}</ProfileEmpty>
            {isOwn ? (
              <Link href="/fragrances" className="link-underline text-sm text-fg-muted">
                {t("emptyCta")}
              </Link>
            ) : null}
          </div>
        ) : (
          <div className="flex flex-col gap-10">
            {byMonth(logs.items).map((group) => (
              <section key={group.key} aria-labelledby={`month-${group.key}`}>
                <h3
                  id={`month-${group.key}`}
                  className="font-serif text-h3 text-fg-muted first-letter:uppercase"
                >
                  {format.dateTime(new Date(`${group.key}-01T00:00:00Z`), {
                    month: "long",
                    year: "numeric",
                    timeZone: "UTC",
                  })}
                </h3>
                <ul className="flex flex-col divide-y divide-line">
                  {group.logs.map((log) => (
                    <LogItem
                      key={log.id}
                      log={log}
                      username={profile.username}
                      isOwn={isOwn}
                      today={today}
                    />
                  ))}
                </ul>
              </section>
            ))}
            <Pagination
              page={page}
              pageCount={logs.pageCount}
              hrefForPage={(p) => `/${profile.username}/diary${p > 1 ? `?page=${p}` : ""}`}
            />
          </div>
        )}
      </div>
    </Container>
  );
}
