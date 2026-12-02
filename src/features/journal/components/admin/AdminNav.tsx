"use client";

import { useTranslations } from "next-intl";

import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/admin/journal", key: "tabArticles" },
  { href: "/admin/journal/sources", key: "tabSources" },
  { href: "/admin/journal/logs", key: "tabLogs" },
] as const;

export function AdminNav() {
  const t = useTranslations("JournalAdmin");
  const pathname = usePathname();
  const active = (href: string) =>
    href === "/admin/journal"
      ? !pathname.startsWith("/admin/journal/sources") &&
        !pathname.startsWith("/admin/journal/logs")
      : pathname.startsWith(href);

  return (
    <nav aria-label={t("navLabel")} className="-mx-4 overflow-x-auto px-4">
      <ul className="flex gap-6 whitespace-nowrap">
        {TABS.map((tab) => (
          <li key={tab.href}>
            <Link
              href={tab.href}
              aria-current={active(tab.href) ? "page" : undefined}
              className={cn(
                "inline-block border-b-2 pb-3 text-xs font-semibold tracking-[0.12em] uppercase",
                active(tab.href)
                  ? "border-accent text-fg"
                  : "border-transparent text-fg-faint hover:text-fg",
              )}
            >
              {t(tab.key)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
