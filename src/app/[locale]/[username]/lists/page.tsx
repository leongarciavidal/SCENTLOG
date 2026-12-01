import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { getCurrentUser } from "@/features/auth/session";
import { ListCard } from "@/features/lists/components/ListCard";
import { getUserLists } from "@/features/lists/queries";
import { loadProfile } from "@/features/profiles/load";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

type Props = PageProps<"/[locale]/[username]/lists">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, username } = await params;
  const profile = await loadProfile(username);
  if (!profile) return {};
  const t = await getTranslations({ locale: locale as Locale, namespace: "Lists" });
  return { title: t("userListsTitle", { name: profile.display_name || profile.username }) };
}

export default async function UserListsPage({ params }: Props) {
  const { locale, username } = await params;
  setRequestLocale(locale as Locale);
  const profile = await loadProfile(username);
  if (!profile) notFound();

  const [t, viewer, lists] = await Promise.all([
    getTranslations("Lists"),
    getCurrentUser(),
    getUserLists(profile.id),
  ]);
  const isOwn = viewer?.id === profile.id;

  return (
    <Container className="flex flex-col gap-8 py-10">
      <div className="flex items-end justify-between gap-4 border-b border-line pb-5">
        <h2 className="section-title">{t("userListsCount", { count: lists.length })}</h2>
        {isOwn ? (
          <Link href="/lists/new" className={buttonClasses("primary", undefined, "sm")}>
            + {t("new")}
          </Link>
        ) : null}
      </div>
      {lists.length === 0 ? (
        <p className="font-serif text-h3 text-fg-muted italic">
          {isOwn ? t("userListsEmptyOwn") : t("userListsEmpty")}
        </p>
      ) : (
        <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {lists.map((list) => (
            <ListCard key={list.id} list={list} showAuthor={false} />
          ))}
        </div>
      )}
    </Container>
  );
}
