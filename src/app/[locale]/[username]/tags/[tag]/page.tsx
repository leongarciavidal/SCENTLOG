import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { FragranceCard } from "@/components/fragrance/FragranceCard";
import { Container } from "@/components/ui/Container";
import { getCurrentUser } from "@/features/auth/session";
import { getEntriesWithTag } from "@/features/diary/queries";
import { LogItem } from "@/features/logs/components/LogItem";
import { getUserLogs } from "@/features/logs/queries";
import { TAG_PATTERN } from "@/features/logs/schemas";
import { ProfileEmpty } from "@/features/profiles/components/ProfileSection";
import { loadProfile } from "@/features/profiles/load";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

type Props = PageProps<"/[locale]/[username]/tags/[tag]">;

function readTag(raw: string) {
  const tag = decodeURIComponent(raw);
  return tag.length <= 30 && TAG_PATTERN.test(tag) ? tag : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, username, tag: raw } = await params;
  const profile = await loadProfile(username);
  const tag = readTag(raw);
  if (!profile || !tag) return {};
  const t = await getTranslations({ locale: locale as Locale, namespace: "Tags" });
  return {
    title: t("tagTitle", { tag, name: profile.display_name || profile.username }),
    robots: { index: false },
  };
}

export default async function TagPage({ params }: Props) {
  const { locale, username, tag: raw } = await params;
  setRequestLocale(locale as Locale);
  const profile = await loadProfile(username);
  const tag = readTag(raw);
  if (!profile || !tag) notFound();

  const [t, viewer, logs, entries] = await Promise.all([
    getTranslations("Tags"),
    getCurrentUser(),
    getUserLogs(profile.id, { tag }),
    getEntriesWithTag(profile.id, tag),
  ]);
  const isOwn = viewer?.id === profile.id;
  const today = new Date().toISOString().slice(0, 10);

  return (
    <Container className="py-10">
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-2 border-b border-rule pb-5">
          <Link
            href={`/${profile.username}/tags`}
            className="eyebrow relative z-10 self-start hover:text-fg"
          >
            ← {t("allTags")}
          </Link>
          <h2 className="text-h2 font-semibold tracking-[0.04em] uppercase">#{tag}</h2>
          <p className="text-xs text-fg-faint">
            {t("summary", { logs: logs.total, entries: entries.length })}
          </p>
        </div>
        {logs.items.length === 0 && entries.length === 0 ? (
          <ProfileEmpty>{t("tagEmpty")}</ProfileEmpty>
        ) : null}
        {entries.length > 0 ? (
          <section aria-labelledby="tag-collection" className="flex flex-col gap-4">
            <h3 id="tag-collection" className="section-title">
              {t("inCollection")}
            </h3>
            <div className="grid grid-cols-3 gap-x-3 gap-y-7 sm:grid-cols-4 lg:grid-cols-6">
              {entries.map((entry) => (
                <FragranceCard key={entry.id} fragrance={entry.fragrance} />
              ))}
            </div>
          </section>
        ) : null}
        {logs.items.length > 0 ? (
          <section aria-labelledby="tag-diary" className="flex flex-col gap-2">
            <h3 id="tag-diary" className="section-title">
              {t("inDiary")}
            </h3>
            <ul className="flex flex-col divide-y divide-line">
              {logs.items.map((log) => (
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
        ) : null}
      </div>
    </Container>
  );
}
