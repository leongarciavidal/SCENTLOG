import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { Container } from "@/components/ui/Container";
import { getCurrentProfile, requireUser } from "@/features/auth/session";
import { AdminNav } from "@/features/journal/components/admin/AdminNav";
import type { Locale } from "@/i18n/routing";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Journal admin: only for profiles with is_admin (others get a 404). */
export default async function JournalAdminLayout({
  children,
  params,
}: LayoutProps<"/[locale]/admin/journal">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  await requireUser(locale, `/${locale}/admin/journal`);
  const profile = await getCurrentProfile();
  if (!profile?.is_admin) notFound();

  const t = await getTranslations("JournalAdmin");
  return (
    <Container className="flex flex-col gap-8 py-10 sm:py-12">
      <div className="flex flex-col gap-4 border-b border-line">
        <p className="eyebrow text-accent">{t("eyebrow")}</p>
        <h1 className="font-serif text-h1">{t("title")}</h1>
        <AdminNav />
      </div>
      {children}
    </Container>
  );
}
