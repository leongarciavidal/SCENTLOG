import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { requireUser } from "@/features/auth/session";
import { MarkSeen } from "@/features/notifications/components/MarkSeen";
import { NotificationItem } from "@/features/notifications/components/NotificationItem";
import { getNotifications, getSeenAt } from "@/features/notifications/queries";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/notifications">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "Notifications" });
  return { title: t("metaTitle"), robots: { index: false } };
}

export default async function NotificationsPage({ params }: PageProps<"/[locale]/notifications">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const user = await requireUser(locale, `/${locale}/notifications`);
  const [t, items, seenAt] = await Promise.all([
    getTranslations("Notifications"),
    getNotifications(user.id),
    getSeenAt(),
  ]);
  const latest = items[0]?.created_at;

  return (
    <Container className="py-10 sm:py-12">
      <div className="max-w-2xl">
        <header className="mb-6 flex flex-col gap-4 border-b border-rule pb-6">
          <h1 className="font-serif text-display">{t("title")}</h1>
          <p className="text-fg-muted">{t("intro")}</p>
        </header>

        {items.length === 0 ? (
          <div className="flex flex-col items-start gap-5 py-6">
            <p className="font-serif text-h3 text-fg-muted italic">{t("empty")}</p>
            <p className="text-sm text-fg-faint">{t("emptyHint")}</p>
            <Link href="/discover" className={buttonClasses("secondary")}>
              {t("discover")}
            </Link>
          </div>
        ) : (
          <ol className="flex flex-col divide-y divide-line">
            {items.map((item) => (
              <NotificationItem key={item.key} item={item} isNew={item.created_at > seenAt} />
            ))}
          </ol>
        )}
        {latest ? <MarkSeen latest={latest} /> : null}
      </div>
    </Container>
  );
}
