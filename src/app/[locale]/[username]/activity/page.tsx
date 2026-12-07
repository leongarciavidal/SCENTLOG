import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { z } from "zod";

import { Container } from "@/components/ui/Container";
import { getCurrentUser } from "@/features/auth/session";
import { ProfileEmpty } from "@/features/profiles/components/ProfileSection";
import { loadProfile } from "@/features/profiles/load";
import { FeedItem } from "@/features/social/components/FeedItem";
import {
  ACTIVITY_FILTERS,
  FEED_PAGE_SIZE,
  getUserActivity,
  type ActivityFilter,
} from "@/features/social/queries";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";

type Props = PageProps<"/[locale]/[username]/activity">;

const FILTERS = Object.keys(ACTIVITY_FILTERS) as ActivityFilter[];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, username } = await params;
  const profile = await loadProfile(username);
  if (!profile) return {};
  const t = await getTranslations({ locale: locale as Locale, namespace: "ProfileActivity" });
  return {
    title: t("metaTitle", { name: profile.display_name || profile.username }),
    robots: { index: false },
  };
}

export default async function ActivityPage({ params, searchParams }: Props) {
  const { locale, username } = await params;
  setRequestLocale(locale as Locale);
  const profile = await loadProfile(username);
  if (!profile) notFound();

  const raw = await searchParams;
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const filter = z
    .enum(FILTERS as [ActivityFilter, ...ActivityFilter[]])
    .catch("all")
    .parse(first(raw.type) ?? "all");
  const before = z.coerce
    .number()
    .int()
    .positive()
    .optional()
    .catch(undefined)
    .parse(first(raw.before));

  const [t, viewer, events] = await Promise.all([
    getTranslations("ProfileActivity"),
    getCurrentUser(),
    getUserActivity(profile.id, { filter, beforeId: before }),
  ]);
  const base = `/${profile.username}/activity`;
  const href = (next: { type?: ActivityFilter; before?: number }) => {
    const search = new URLSearchParams();
    const type = next.type ?? filter;
    if (type !== "all") search.set("type", type);
    if (next.before) search.set("before", String(next.before));
    const value = search.toString();
    return value ? `${base}?${value}` : base;
  };
  const last = events.at(-1);

  return (
    <Container className="py-10">
      <div className="flex max-w-3xl flex-col gap-6">
        <nav
          aria-label={t("filtersLabel")}
          className="flex flex-wrap gap-2 border-b border-rule pb-5"
        >
          {FILTERS.map((key) => (
            <Link
              key={key}
              href={href({ type: key })}
              aria-current={filter === key ? "page" : undefined}
              className={cn(
                "inline-flex h-8 items-center rounded-sm px-3 text-secondary font-semibold",
                filter === key
                  ? "bg-accent text-canvas"
                  : "bg-elevated text-fg-muted hover:text-fg",
              )}
            >
              {t(`filters.${key}`)}
            </Link>
          ))}
        </nav>
        {events.length === 0 ? (
          <ProfileEmpty>{t("empty")}</ProfileEmpty>
        ) : (
          <ol className="flex flex-col divide-y divide-line">
            {events.map((event) => (
              <FeedItem
                key={event.id}
                event={event}
                viewerId={viewer?.id ?? null}
                showAvatar={false}
              />
            ))}
          </ol>
        )}
        {events.length === FEED_PAGE_SIZE && last ? (
          <Link
            href={href({ before: last.id })}
            className="link-underline self-start text-sm text-fg-muted"
          >
            {t("older")}
          </Link>
        ) : null}
      </div>
    </Container>
  );
}
