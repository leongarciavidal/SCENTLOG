import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { Container } from "@/components/ui/Container";
import { getCurrentUser } from "@/features/auth/session";
import { getUserTags } from "@/features/logs/queries";
import { ProfileEmpty } from "@/features/profiles/components/ProfileSection";
import { loadProfile } from "@/features/profiles/load";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

type Props = PageProps<"/[locale]/[username]/tags">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, username } = await params;
  const profile = await loadProfile(username);
  if (!profile) return {};
  const t = await getTranslations({ locale: locale as Locale, namespace: "Tags" });
  return { title: t("metaTitle", { name: profile.display_name || profile.username }) };
}

export default async function TagsPage({ params }: Props) {
  const { locale, username } = await params;
  setRequestLocale(locale as Locale);
  const profile = await loadProfile(username);
  if (!profile) notFound();

  const [t, viewer, tags] = await Promise.all([
    getTranslations("Tags"),
    getCurrentUser(),
    getUserTags(profile.id),
  ]);
  const isOwn = viewer?.id === profile.id;
  const max = Math.max(1, ...tags.map((tag) => tag.count));

  return (
    <Container className="flex flex-col gap-8 py-10">
      <div className="flex flex-col gap-2 border-b border-line pb-5">
        <h2 className="section-title">{t("count", { count: tags.length })}</h2>
        <p className="text-xs text-fg-faint">{t("explain")}</p>
      </div>
      {tags.length === 0 ? (
        <ProfileEmpty>{isOwn ? t("emptyOwn") : t("empty")}</ProfileEmpty>
      ) : (
        <ul className="flex flex-wrap items-baseline gap-x-5 gap-y-3">
          {tags.map(({ tag, count }) => (
            <li key={tag}>
              <Link
                href={`/${profile.username}/tags/${encodeURIComponent(tag)}`}
                className="group inline-flex items-baseline gap-1.5 text-fg-muted hover:text-accent"
                style={{ fontSize: `${0.875 + (count / max) * 0.75}rem` }}
              >
                #{tag}
                <span className="text-xs text-fg-faint tabular-nums">{count}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Container>
  );
}
