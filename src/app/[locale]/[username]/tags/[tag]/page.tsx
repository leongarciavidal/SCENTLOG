import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { Container } from "@/components/ui/Container";
import { getCurrentUser } from "@/features/auth/session";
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

  const [t, viewer, logs] = await Promise.all([
    getTranslations("Tags"),
    getCurrentUser(),
    getUserLogs(profile.id, { tag }),
  ]);
  const isOwn = viewer?.id === profile.id;
  const today = new Date().toISOString().slice(0, 10);

  return (
    <Container className="py-10">
      <div className="flex max-w-4xl flex-col gap-6">
        <div className="flex flex-col gap-2 border-b border-line pb-5">
          <Link href={`/${profile.username}/tags`} className="eyebrow self-start hover:text-fg">
            ← {t("allTags")}
          </Link>
          <h2 className="font-serif text-h2">#{tag}</h2>
          <p className="text-xs text-fg-faint">{t("logsWithTag", { count: logs.total })}</p>
        </div>
        {logs.items.length === 0 ? (
          <ProfileEmpty>{t("tagEmpty")}</ProfileEmpty>
        ) : (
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
        )}
      </div>
    </Container>
  );
}
