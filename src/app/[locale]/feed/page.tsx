import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { z } from "zod";

import { DemoBadge } from "@/components/demo/DemoBadge";
import { Avatar } from "@/components/profile/Avatar";
import { buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { requireUser } from "@/features/auth/session";
import { getDiscoverProfiles } from "@/features/fragrances/queries";
import { FeedGroup } from "@/features/social/components/FeedGroup";
import { FeedItem } from "@/features/social/components/FeedItem";
import { FollowButton } from "@/features/social/components/FollowButton";
import {
  FEED_KINDS,
  FEED_PAGE_SIZE,
  FEED_SCOPES,
  getFeedV2,
  getFollowedIds,
  getFollowingCount,
  groupFeed,
  type FeedKind,
} from "@/features/social/queries";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/[locale]/feed">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "Feed" });
  return { title: t("metaTitle"), robots: { index: false } };
}

const KINDS = Object.keys(FEED_KINDS) as FeedKind[];
const paramsSchema = z.object({
  scope: z.enum(FEED_SCOPES).catch("following"),
  kind: z.enum(KINDS as [FeedKind, ...FeedKind[]]).catch("all"),
  before: z.coerce.number().int().positive().optional().catch(undefined),
});

export default async function FeedPage({ params, searchParams }: PageProps<"/[locale]/feed">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const user = await requireUser(locale, `/${locale}/feed`);

  const raw = await searchParams;
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const { scope, kind, before } = paramsSchema.parse({
    scope: first(raw.scope),
    kind: first(raw.kind),
    before: first(raw.before),
  });

  const [t, events, followingCount] = await Promise.all([
    getTranslations("Feed"),
    getFeedV2({ scope, kind, before }),
    getFollowingCount(user.id),
  ]);
  const rows = groupFeed(events);
  const last = events.at(-1);
  // Following nobody yet: suggest people right here instead of a dead end.
  const suggestions =
    scope === "following" && followingCount === 0
      ? (await getDiscoverProfiles(6)).filter((p) => p.id !== user.id)
      : [];
  const followed = await getFollowedIds(
    user.id,
    suggestions.map((p) => p.id),
  );
  const href = (next: { scope?: string; kind?: string; before?: number }) => {
    const query = new URLSearchParams();
    const s = next.scope ?? scope;
    const k = next.kind ?? kind;
    if (s !== "following") query.set("scope", s);
    if (k !== "all") query.set("kind", k);
    if (next.before) query.set("before", String(next.before));
    const value = query.toString();
    return `/feed${value ? `?${value}` : ""}`;
  };

  return (
    <Container className="py-10 sm:py-12">
      <div className="max-w-2xl">
        <header className="mb-6 flex flex-col gap-4 border-b border-rule pb-6">
          <p className="eyebrow text-accent">{t("eyebrow")}</p>
          <h1 className="text-display">{t("title")}</h1>
          <p className="text-fg-muted">{t(scope === "community" ? "introCommunity" : "intro")}</p>
        </header>

        <nav aria-label={t("scopeLabel")} className="mb-5 flex gap-6 border-b border-line">
          {FEED_SCOPES.map((s) => (
            <Link
              key={s}
              href={href({ scope: s, kind: "all" })}
              aria-current={s === scope ? "page" : undefined}
              className={cn(
                "-mb-px border-b-2 pb-3 text-sm font-semibold",
                s === scope
                  ? "border-accent text-fg"
                  : "border-transparent text-fg-muted hover:text-fg",
              )}
            >
              {t(`scopes.${s}`)}
            </Link>
          ))}
        </nav>
        <ul aria-label={t("kindLabel")} className="mb-6 flex flex-wrap gap-2">
          {KINDS.map((k) => (
            <li key={k}>
              <Link
                href={href({ kind: k })}
                aria-current={k === kind ? "true" : undefined}
                className={cn(
                  "chip inline-block",
                  k === kind && "border-fg bg-fg text-canvas hover:text-canvas",
                )}
              >
                {t(`kinds.${k}`)}
              </Link>
            </li>
          ))}
        </ul>

        {suggestions.length > 0 ? (
          <section className="mb-8 flex flex-col gap-4 border border-line bg-surface p-5">
            <h2 className="text-h3">{t("suggestTitle")}</h2>
            <p className="text-sm text-fg-muted">{t("suggestBody")}</p>
            <ul className="flex flex-col divide-y divide-line">
              {suggestions.map((person) => (
                <li key={person.id} className="flex items-center gap-3 py-3">
                  <Avatar
                    url={person.avatar_url}
                    name={person.display_name || person.username}
                    size="sm"
                  />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="flex items-center gap-2">
                      <Link
                        href={`/${person.username}`}
                        className="truncate font-semibold text-fg hover:text-accent"
                      >
                        {person.display_name || person.username}
                      </Link>
                      {person.is_demo ? <DemoBadge /> : null}
                    </span>
                    <span className="folio">
                      {t("suggestStats", { reviews: person.reviews, lists: person.lists })}
                    </span>
                  </span>
                  <FollowButton
                    targetId={person.id}
                    following={followed.has(person.id)}
                    size="small"
                  />
                </li>
              ))}
            </ul>
            <Link
              href={href({ scope: "community" })}
              className="link-underline text-sm text-fg-muted"
            >
              {t("seeCommunity")}
            </Link>
          </section>
        ) : null}

        {rows.length === 0 ? (
          <div className="flex flex-col items-start gap-5 py-6">
            <p className="text-h3 text-fg-muted">{kind === "all" ? t("empty") : t("emptyKind")}</p>
            <p className="text-sm text-fg-faint">{t("emptyHint")}</p>
            <Link href="/discover" className={buttonClasses("secondary")}>
              {t("browse")}
            </Link>
          </div>
        ) : (
          <>
            <ol className="flex flex-col divide-y divide-line">
              {rows.map((row) =>
                row.kind === "group" ? (
                  <FeedGroup key={row.events[0].id} events={row.events} viewerId={user.id} />
                ) : (
                  <FeedItem key={row.event.id} event={row.event} viewerId={user.id} />
                ),
              )}
            </ol>
            {events.length === FEED_PAGE_SIZE && last ? (
              <Link
                href={href({ before: last.id })}
                className="link-underline mt-10 inline-block text-sm text-fg-muted"
              >
                {t("older")} →
              </Link>
            ) : null}
          </>
        )}
      </div>
    </Container>
  );
}
