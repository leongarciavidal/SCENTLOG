import { getFormatter, getLocale, getTranslations } from "next-intl/server";

import { FragranceArtwork } from "@/components/fragrance/FragranceArtwork";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import type { DiaryLog } from "../queries";

/** "2026-12" → the previous / next month in the same format. */
export function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/**
 * Month grid of the journal. Each day shows the bottles worn that day (up to
 * two, then "+n"); a day with logs links to its entries below the grid.
 * Weeks start on Monday in Spanish and on Sunday in English.
 */
export async function JournalCalendar({
  month,
  today,
  logs,
  baseHref,
}: {
  month: string;
  today: string;
  logs: DiaryLog[];
  baseHref: string;
}) {
  const [t, format, locale] = await Promise.all([
    getTranslations("WearJournal.calendar"),
    getFormatter(),
    getLocale(),
  ]);
  const [year, m] = month.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(year, m, 0)).getUTCDate();
  const firstWeekday = new Date(Date.UTC(year, m - 1, 1)).getUTCDay(); // 0 = Sunday
  const weekStart = locale === "en" ? 0 : 1;
  const lead = (firstWeekday - weekStart + 7) % 7;

  const byDay = new Map<string, DiaryLog[]>();
  for (const log of logs) {
    const list = byDay.get(log.worn_on) ?? [];
    list.push(log);
    byDay.set(log.worn_on, list);
  }

  const isCurrent = month === today.slice(0, 7);
  const isFuture = month > today.slice(0, 7);
  const elapsed = isFuture ? 0 : isCurrent ? Number(today.slice(8, 10)) : daysInMonth;
  const logged = [...byDay.keys()].length;

  const weekdayNames = Array.from({ length: 7 }, (_, i) =>
    format.dateTime(new Date(Date.UTC(2024, 0, 7 + ((i + weekStart) % 7))), {
      weekday: "short",
      timeZone: "UTC",
    }),
  );
  const monthLabel = format.dateTime(new Date(Date.UTC(year, m - 1, 1)), {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  const cells: (string | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`),
  ];
  while (cells.length % 7) cells.push(null);

  return (
    <section aria-labelledby="journal-month" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h3 id="journal-month" className="text-h2 first-letter:uppercase">
            {monthLabel}
          </h3>
          {elapsed > 0 ? (
            <p className="text-xs text-fg-faint">
              {t("logged", { logged, elapsed })}
              {elapsed - logged > 0 ? ` · ${t("unlogged", { count: elapsed - logged })}` : ""}
            </p>
          ) : null}
        </div>
        <nav aria-label={t("nav")} className="flex items-center gap-1">
          <Link
            href={`${baseHref}&month=${shiftMonth(month, -1)}`}
            scroll={false}
            className="flex h-8 items-center rounded-md px-3 text-sm text-fg-muted hover:bg-elevated hover:text-fg"
          >
            ← {t("previous")}
          </Link>
          {!isCurrent ? (
            <Link
              href={baseHref}
              scroll={false}
              className="flex h-8 items-center rounded-md px-3 text-sm text-fg-muted hover:bg-elevated hover:text-fg"
            >
              {t("today")}
            </Link>
          ) : null}
          {!isCurrent && !isFuture ? (
            <Link
              href={`${baseHref}&month=${shiftMonth(month, 1)}`}
              scroll={false}
              className="flex h-8 items-center rounded-md px-3 text-sm text-fg-muted hover:bg-elevated hover:text-fg"
            >
              {t("next")} →
            </Link>
          ) : null}
        </nav>
      </div>

      <div aria-hidden="true" className="grid grid-cols-7 gap-1 sm:gap-1.5">
        {weekdayNames.map((name) => (
          <span
            key={name}
            className="text-center text-[0.625rem] font-semibold tracking-[0.08em] text-fg-faint uppercase"
          >
            {name}
          </span>
        ))}
      </div>
      <ol aria-labelledby="journal-month" className="grid grid-cols-7 gap-1 sm:gap-1.5">
        {cells.map((day, i) => {
          if (!day) return <li key={`empty-${i}`} aria-hidden="true" />;
          const entries = byDay.get(day) ?? [];
          const isToday = day === today;
          const future = day > today;
          const label = format.dateTime(new Date(`${day}T00:00:00Z`), {
            weekday: "long",
            day: "numeric",
            month: "long",
            timeZone: "UTC",
          });
          const body = (
            <>
              <span className="sr-only">
                {label}:{" "}
                {entries.length ? entries.map((l) => l.fragrance.name).join(", ") : t("noLog")}
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  "text-[0.6875rem] font-semibold tabular-nums",
                  isToday ? "text-accent" : entries.length ? "text-fg" : "text-fg-faint",
                )}
              >
                {Number(day.slice(8))}
              </span>
              {entries.length ? (
                <span aria-hidden="true" className="flex items-end gap-0.5">
                  {entries.slice(0, 2).map((log) => (
                    <FragranceArtwork
                      key={log.id}
                      name={log.fragrance.name}
                      brand={log.fragrance.brand.name}
                      concentrationShort={log.fragrance.concentration.toUpperCase()}
                      year={log.fragrance.release_year}
                      imageUrl={log.fragrance.image_url}
                      familySlug={log.fragrance.family?.slug}
                      size="thumb"
                      className="w-4 sm:w-6"
                    />
                  ))}
                  {entries.length > 2 ? (
                    <span className="text-[0.625rem] text-fg-muted">+{entries.length - 2}</span>
                  ) : null}
                </span>
              ) : null}
            </>
          );
          const classes = cn(
            "flex aspect-square flex-col justify-between rounded-md p-1 sm:aspect-[5/4] sm:p-1.5",
            entries.length
              ? "bg-surface ring-1 ring-line hover:ring-line-strong"
              : future
                ? "ring-1 ring-line/60 ring-inset" // days still to come: outline only
                : "bg-elevated/30",
            isToday && "ring-1 ring-accent",
          );
          return (
            <li key={day} className="flex">
              {entries.length ? (
                <a href={`#day-${day}`} className={cn(classes, "w-full")}>
                  {body}
                </a>
              ) : (
                <span className={cn(classes, "w-full")}>{body}</span>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
