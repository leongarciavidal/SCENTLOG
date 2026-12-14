import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { z } from "zod";

import { Container } from "@/components/ui/Container";
import { Pagination } from "@/components/ui/Pagination";
import { getCurrentUser } from "@/features/auth/session";
import { getCardsById } from "@/features/discover/queries";
import { getFragranceCardBySlug } from "@/features/fragrances/queries";
import { JournalCalendar } from "@/features/logs/components/JournalCalendar";
import { JournalStats } from "@/features/logs/components/JournalStats";
import { LogItem } from "@/features/logs/components/LogItem";
import { getMonthLogs, getUserLogs, getWearStats, type DiaryLog } from "@/features/logs/queries";
import { ProfileEmpty } from "@/features/profiles/components/ProfileSection";
import { loadProfile } from "@/features/profiles/load";
import { QuickLogButton } from "@/features/quicklog/components/QuickLogButton";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";

type Props = PageProps<"/[locale]/[username]/diary">;

const VIEWS = ["calendar", "list", "stats"] as const;
type View = (typeof VIEWS)[number];

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, username } = await params;
  const profile = await loadProfile(username);
  if (!profile) return {};
  const t = await getTranslations({ locale: locale as Locale, namespace: "Logs" });
  return { title: t("metaTitle", { name: profile.display_name || profile.username }) };
}

/** Groups logs (already ordered) by a key. */
function groupBy(logs: DiaryLog[], key: (log: DiaryLog) => string) {
  const groups: { key: string; logs: DiaryLog[] }[] = [];
  for (const log of logs) {
    const k = key(log);
    const last = groups.at(-1);
    if (last?.key === k) last.logs.push(log);
    else groups.push({ key: k, logs: [log] });
  }
  return groups;
}

/**
 * The fragrance journal: every day a fragrance was worn or tried.
 *   calendar (default) – month grid + that month's entries, day by day
 *   list               – everything, newest first (also per fragrance or tag)
 *   stats              – frequency, rotation, seasons, contexts, feelings
 * Private logs are only ever seen by their owner (row level security).
 */
export default async function DiaryPage({ params, searchParams }: Props) {
  const { locale, username } = await params;
  setRequestLocale(locale as Locale);
  const profile = await loadProfile(username);
  if (!profile) notFound();

  const raw = await searchParams;
  const today = new Date().toISOString().slice(0, 10);
  const fragranceSlug = first(raw.fragrance);
  const requestedView = first(raw.view);
  const view: View = fragranceSlug
    ? "list"
    : (VIEWS as readonly string[]).includes(requestedView ?? "")
      ? (requestedView as View)
      : "calendar";
  const page = z.coerce
    .number()
    .int()
    .min(1)
    .max(1000)
    .catch(1)
    .parse(first(raw.page) ?? 1);
  const monthParam = first(raw.month);
  const month =
    monthParam && /^\d{4}-(0[1-9]|1[0-2])$/.test(monthParam) && monthParam <= today.slice(0, 7)
      ? monthParam
      : today.slice(0, 7);
  const hemisphere = first(raw.hemisphere) === "south" ? "south" : "north";

  const [t, tj, format, viewer, fragrance] = await Promise.all([
    getTranslations("Logs"),
    getTranslations("WearJournal"),
    getFormatter(),
    getCurrentUser(),
    fragranceSlug ? getFragranceCardBySlug(fragranceSlug) : null,
  ]);
  if (fragranceSlug && !fragrance) notFound();
  const isOwn = viewer?.id === profile.id;
  const base = `/${profile.username}/diary`;

  const [listLogs, monthLogs, stats] = await Promise.all([
    view === "list" ? getUserLogs(profile.id, { page, fragranceId: fragrance?.id }) : null,
    view === "calendar" ? getMonthLogs(profile.id, month) : null,
    view === "stats" || view === "calendar" ? getWearStats(profile.id, today) : null,
  ]);
  const cards =
    view === "stats" && stats
      ? await getCardsById([...stats.top.map((r) => r.id), ...stats.neglected.map((r) => r.id)])
      : new Map();
  const total = view === "list" ? (listLogs?.total ?? 0) : (stats?.total ?? 0);
  const empty = total === 0;

  const tabs = VIEWS.map((v) => ({
    v,
    href: v === "calendar" ? base : `${base}?view=${v}`,
    label: tj(`views.${v}`),
  }));

  return (
    <Container className="py-10">
      <div className="flex max-w-5xl flex-col gap-8">
        <div className="flex flex-col gap-4 border-b border-rule pb-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-2">
              <h2 className="section-title">
                {fragrance
                  ? tj("historyTitle", { name: fragrance.name })
                  : t("count", { count: total })}
              </h2>
              <p className="max-w-xl text-xs text-fg-faint">
                {fragrance
                  ? tj("historyCount", { count: total })
                  : isOwn
                    ? tj("explainOwn")
                    : t("explain")}
              </p>
            </div>
            {isOwn ? <QuickLogButton signedIn variant="hero" /> : null}
          </div>
          {fragrance ? (
            <Link href={base} className="link-underline self-start text-sm text-fg-muted">
              ← {tj("allEntries")}
            </Link>
          ) : (
            <nav aria-label={tj("viewsLabel")} className="flex gap-1">
              {tabs.map((tab) => (
                <Link
                  key={tab.v}
                  href={tab.href}
                  scroll={false}
                  aria-current={tab.v === view ? "page" : undefined}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-sm",
                    tab.v === view
                      ? "bg-fg text-canvas"
                      : "text-fg-muted ring-1 ring-line ring-inset hover:text-fg",
                  )}
                >
                  {tab.label}
                </Link>
              ))}
            </nav>
          )}
        </div>

        {empty && view !== "calendar" ? (
          <div className="flex flex-col items-start gap-3">
            <ProfileEmpty>{isOwn ? t("emptyOwn") : t("empty")}</ProfileEmpty>
            {isOwn ? (
              <Link href="/fragrances" className="link-underline text-sm text-fg-muted">
                {t("emptyCta")}
              </Link>
            ) : null}
          </div>
        ) : view === "stats" && stats ? (
          <JournalStats
            stats={stats}
            cards={cards}
            isOwn={isOwn}
            hemisphere={hemisphere}
            hemisphereHref={(h) => `${base}?view=stats${h === "south" ? "&hemisphere=south" : ""}`}
            username={profile.username}
          />
        ) : view === "calendar" ? (
          <div className="flex flex-col gap-10">
            {empty ? (
              <div className="flex flex-col items-start gap-3">
                <ProfileEmpty>{isOwn ? t("emptyOwn") : t("empty")}</ProfileEmpty>
              </div>
            ) : null}
            <JournalCalendar
              month={month}
              today={today}
              logs={monthLogs ?? []}
              baseHref={`${base}?view=calendar`}
            />
            {monthLogs && monthLogs.length ? (
              <div className="flex flex-col gap-8">
                {groupBy([...monthLogs].reverse(), (log) => log.worn_on).map((group) => (
                  <section
                    key={group.key}
                    id={`day-${group.key}`}
                    aria-labelledby={`day-title-${group.key}`}
                    className="scroll-mt-24"
                  >
                    <h3
                      id={`day-title-${group.key}`}
                      className="text-h3 text-fg-muted first-letter:uppercase"
                    >
                      {format.dateTime(new Date(`${group.key}T00:00:00Z`), {
                        weekday: "long",
                        day: "numeric",
                        month: "long",
                        timeZone: "UTC",
                      })}
                    </h3>
                    <ul className="flex flex-col divide-y divide-line">
                      {group.logs.map((log) => (
                        <LogItem
                          key={log.id}
                          log={log}
                          username={profile.username}
                          isOwn={isOwn}
                          today={today}
                        />
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            ) : !empty ? (
              <p className="text-sm text-fg-faint">{tj("calendar.emptyMonth")}</p>
            ) : null}
          </div>
        ) : listLogs ? (
          <div className="flex flex-col gap-10">
            {groupBy(listLogs.items, (log) => log.worn_on.slice(0, 7)).map((group) => (
              <section key={group.key} aria-labelledby={`month-${group.key}`}>
                <h3 id={`month-${group.key}`} className="text-h3 text-fg-muted">
                  {format.dateTime(new Date(`${group.key}-01T00:00:00Z`), {
                    month: "long",
                    year: "numeric",
                    timeZone: "UTC",
                  })}
                </h3>
                <ul className="flex flex-col divide-y divide-line">
                  {group.logs.map((log) => (
                    <LogItem
                      key={log.id}
                      log={log}
                      username={profile.username}
                      isOwn={isOwn}
                      today={today}
                    />
                  ))}
                </ul>
              </section>
            ))}
            <Pagination
              page={page}
              pageCount={listLogs.pageCount}
              hrefForPage={(p) => {
                const q = new URLSearchParams();
                if (fragrance) q.set("fragrance", fragrance.slug);
                else q.set("view", "list");
                if (p > 1) q.set("page", String(p));
                return `${base}?${q}`;
              }}
            />
          </div>
        ) : null}
      </div>
    </Container>
  );
}
