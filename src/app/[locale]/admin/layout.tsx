import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";

import { ADMIN_NAMESPACES, CLIENT_NAMESPACES, pickMessages } from "@/i18n/client-messages";

/**
 * The admin screens' own translations are sent only here, so ordinary visitors
 * do not download them with every page.
 */
export default async function AdminLayout({ children }: LayoutProps<"/[locale]/admin">) {
  const messages = await getMessages();
  return (
    <NextIntlClientProvider
      messages={pickMessages(messages, [...CLIENT_NAMESPACES, ...ADMIN_NAMESPACES])}
    >
      {children}
    </NextIntlClientProvider>
  );
}
