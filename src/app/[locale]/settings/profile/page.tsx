import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { getCurrentProfile, requireUser } from "@/features/auth/session";
import { DeleteAccountForm } from "@/features/account/components/DeleteAccountForm";
import { AvatarUploader } from "@/features/profiles/components/AvatarUploader";
import { BannerEditor } from "@/features/profiles/components/BannerEditor";
import { ProfileForm } from "@/features/profiles/components/ProfileForm";
import { ThemeSwitch } from "@/features/theme/ThemeToggle";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/settings/profile">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "Settings" });
  return { title: t("metaTitle"), robots: { index: false } };
}

export default async function SettingsProfilePage({
  params,
}: PageProps<"/[locale]/settings/profile">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const user = await requireUser(locale, `/${locale}/settings/profile`);
  const profile = await getCurrentProfile();
  if (!profile) throw new Error("Profile not found for signed-in user");

  const t = await getTranslations("Settings");
  const ta = await getTranslations("Account");
  const tt = await getTranslations("Theme");

  return (
    <Container className="py-10 sm:py-12">
      <div className="max-w-2xl">
        <header className="mb-8 flex flex-col gap-6 border-b border-rule pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-4">
            <p className="eyebrow text-accent">{t("eyebrow")}</p>
            <h1 className="text-h1">{t("title")}</h1>
          </div>
          <Link href={`/${profile.username}`} className="link-underline text-sm text-fg-muted">
            {t("viewProfile")}
          </Link>
        </header>

        <div className="flex flex-col gap-10">
          <AvatarUploader
            initialUrl={profile.avatar_url}
            name={profile.display_name || profile.username}
          />

          <BannerEditor
            initialPath={profile.banner_path}
            initialX={profile.banner_position_x}
            initialY={profile.banner_position_y}
          />

          <ProfileForm
            initial={{
              username: profile.username,
              display_name: profile.display_name ?? "",
              bio: profile.bio ?? "",
              location: profile.location ?? "",
              locale: profile.locale,
            }}
          />

          <section
            aria-labelledby="appearance-title"
            className="flex flex-col gap-4 border-t border-line pt-10"
          >
            <h2 id="appearance-title" className="section-title">
              {tt("settingsTitle")}
            </h2>
            <p className="text-sm text-fg-muted">{tt("settingsHint")}</p>
            <ThemeSwitch className="self-start" />
          </section>

          <section className="flex flex-col gap-5 border-t border-line pt-10">
            <h2 className="section-title">{t("topFour")}</h2>
            <Link href="/settings/favorites" className={buttonClasses("secondary", "self-start")}>
              {t("editTopFour")}
            </Link>
          </section>

          <section className="flex flex-col gap-5 border-t border-line pt-10">
            <h2 className="section-title">{t("security")}</h2>
            {user.email ? (
              <p className="text-sm text-fg-muted">{t("email", { email: user.email })}</p>
            ) : null}
            <Link href="/reset-password" className={buttonClasses("secondary", "self-start")}>
              {t("changePassword")}
            </Link>
          </section>

          <section className="flex flex-col gap-5 border-t border-line pt-10">
            <h2 className="section-title">{ta("dataTitle")}</h2>
            <p className="text-sm text-fg-muted">{ta("dataBody")}</p>
            {/* Plain link: a file download, not a page navigation. */}
            <a
              href="/api/account/export"
              className={buttonClasses("secondary", "self-start")}
              download
            >
              {ta("download")}
            </a>
          </section>

          <section className="border-t border-line pt-10">
            <DeleteAccountForm username={profile.username} />
          </section>
        </div>
      </div>
    </Container>
  );
}
