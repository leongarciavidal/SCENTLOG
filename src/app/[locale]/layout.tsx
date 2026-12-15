import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";

import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { hasPublishedJournal } from "@/features/journal/queries";
import { CLIENT_NAMESPACES, pickMessages } from "@/i18n/client-messages";
import { routing } from "@/i18n/routing";
import { siteUrl } from "@/lib/env";

import { MotionRuntime } from "@/features/motion/MotionRuntime";
import { ViewerProvider } from "@/features/viewer/ViewerProvider";
import { THEME_SCRIPT } from "@/features/theme/theme";

import "../globals.css";

// One family for everything (SIL OFL): variable weight and optical size, so
// large headlines and small labels are each drawn at their own size.
const inter = Inter({
  subsets: ["latin"],
  axes: ["opsz"],
  variable: "--font-inter",
  display: "swap",
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as "en" | "es", namespace: "Metadata" });

  return {
    metadataBase: new URL(siteUrl),
    title: { default: t("title"), template: "%s — SCENTLOG" },
    description: t("description"),
    openGraph: { title: t("title"), description: t("description"), siteName: "SCENTLOG" },
    twitter: { card: "summary_large_image" },
  };
}

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  // Enables static rendering for this locale.
  setRequestLocale(locale);
  const [t, messages] = await Promise.all([getTranslations("Common"), getMessages()]);

  return (
    // suppressHydrationWarning: the theme script below may set data-theme on
    // <html> before React hydrates; only this element's attributes are exempt.
    <html lang={locale} className={inter.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        <NextIntlClientProvider messages={pickMessages(messages, CLIENT_NAMESPACES)}>
          <a
            href="#main"
            className="sr-only z-50 rounded-sm bg-accent px-4 py-2 font-semibold text-canvas focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
          >
            {t("skipToContent")}
          </a>
          <ViewerProvider>
            <SiteHeader />
            <main id="main" className="flex-1">
              {children}
            </main>
          </ViewerProvider>
          <SiteFooter showJournal={await hasPublishedJournal()} />
          <MotionRuntime />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
