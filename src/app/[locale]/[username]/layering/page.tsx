import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { getCurrentUser } from "@/features/auth/session";
import { LayeringCard } from "@/features/layering/components/LayeringCard";
import { getSavedLayerings, getUserLayerings } from "@/features/layering/queries";
import { loadProfile } from "@/features/profiles/load";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

type Props = PageProps<"/[locale]/[username]/layering">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, username } = await params;
  const profile = await loadProfile(username);
  if (!profile) return {};
  const t = await getTranslations({ locale: locale as Locale, namespace: "Layering" });
  return { title: `${t("eyebrow")} · ${profile.display_name || profile.username}` };
}

export default async function UserLayeringPage({ params }: Props) {
  const { locale, username } = await params;
  setRequestLocale(locale as Locale);
  const profile = await loadProfile(username);
  if (!profile) notFound();

  const [t, viewer, layerings] = await Promise.all([
    getTranslations("Layering"),
    getCurrentUser(),
    getUserLayerings(profile.id),
  ]);
  const isOwn = viewer?.id === profile.id;
  const saved = isOwn ? await getSavedLayerings(profile.id) : [];

  return (
    <Container className="flex flex-col gap-12 py-10">
      <section className="flex flex-col gap-8">
        <div className="flex items-end justify-between gap-4 border-b border-rule pb-5">
          <h2 className="section-title">
            {t("eyebrow")} · {layerings.length}
          </h2>
          {isOwn ? (
            <Link href="/layering/new" className={buttonClasses("primary", undefined, "sm")}>
              + {t("new")}
            </Link>
          ) : null}
        </div>
        {layerings.length === 0 ? (
          <p className="text-h3 text-fg-muted">{isOwn ? t("emptyMine") : t("emptyUser")}</p>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {layerings.map((layering) => (
              <LayeringCard key={layering.id} layering={layering} showAuthor={false} />
            ))}
          </div>
        )}
      </section>
      {isOwn ? (
        <section className="flex flex-col gap-8">
          <h2 className="section-title border-b border-rule pb-5">{t("saved")}</h2>
          {saved.length === 0 ? (
            <p className="text-fg-muted">{t("emptySaved")}</p>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {saved.map((layering) => (
                <LayeringCard key={layering.id} layering={layering} />
              ))}
            </div>
          )}
        </section>
      ) : null}
    </Container>
  );
}
