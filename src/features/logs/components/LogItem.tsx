import { getFormatter, getTranslations } from "next-intl/server";

import { FragranceArtwork } from "@/components/fragrance/FragranceArtwork";
import { RatingStars } from "@/components/ui/RatingStars";
import { Link } from "@/i18n/navigation";

import type { DiaryLog } from "../queries";
import type { Feeling, Occasion, Weather } from "../constants";
import { LogActions } from "./LogActions";

/**
 * One diary row (Letterboxd diary style): day, fragrance, rating, occasion,
 * note and tags. Owners get inline edit/delete.
 */
export async function LogItem({
  log,
  username,
  isOwn,
  today,
  compact = false,
}: {
  log: DiaryLog;
  username: string;
  isOwn: boolean;
  today: string;
  compact?: boolean;
}) {
  const [t, format] = await Promise.all([getTranslations("Logs"), getFormatter()]);
  const date = new Date(`${log.worn_on}T00:00:00Z`);
  const rating = log.rating === null ? null : Number(log.rating);
  const f = log.fragrance;

  return (
    <li className={compact ? "flex gap-3 py-3" : "flex gap-4 py-5 sm:gap-6"}>
      <div className={compact ? "w-9 shrink-0 text-center" : "w-12 shrink-0 text-center"}>
        <span className="block text-meta font-semibold tracking-[0.08em] text-fg-faint uppercase">
          {format.dateTime(date, { month: "short", timeZone: "UTC" })}
        </span>
        <span
          className={
            compact
              ? "block text-h3 font-semibold tabular-nums"
              : "block text-h2 font-semibold tabular-nums"
          }
        >
          {format.dateTime(date, { day: "numeric", timeZone: "UTC" })}
        </span>
      </div>

      <Link
        href={`/fragrances/${f.slug}`}
        className={compact ? "group w-10 shrink-0" : "group w-14 shrink-0 sm:w-16"}
        aria-hidden="true"
        tabIndex={-1}
      >
        <FragranceArtwork
          name={f.name}
          brand={f.brand.name}
          concentrationShort={f.concentration.toUpperCase()}
          year={f.release_year}
          imageUrl={f.image_url}
          familySlug={f.family?.slug}
          className="[&_span]:hidden"
        />
      </Link>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <p className="eyebrow truncate">{f.brand.name}</p>
        <Link
          href={`/fragrances/${f.slug}`}
          className={
            compact
              ? "truncate text-sm font-semibold hover:text-accent"
              : "text-h3 hover:text-accent"
          }
        >
          {f.name}
        </Link>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-faint">
          {rating !== null ? (
            <RatingStars rating={rating} label={t("ratingLabel", { rating })} />
          ) : null}
          {log.worn_at ? <span className="tabular-nums">{log.worn_at.slice(0, 5)}</span> : null}
          {log.occasion ? <span>{t(`occasions.${log.occasion as Occasion}`)}</span> : null}
          {log.weather || log.temperature_c !== null ? (
            <span>
              {log.weather ? t(`weathers.${log.weather as Weather}`) : null}
              {log.weather && log.temperature_c !== null ? " · " : null}
              {log.temperature_c !== null ? `${log.temperature_c} °C` : null}
            </span>
          ) : null}
          {log.is_private ? <span className="text-accent">{t("privateBadge")}</span> : null}
        </div>
        {!compact && log.feelings.length > 0 ? (
          <p className="text-xs text-fg-muted">
            <span className="sr-only">{t("feelings")}: </span>
            {log.feelings.map((f) => t(`feelingNames.${f as Feeling}`)).join(" · ")}
          </p>
        ) : null}
        {!compact && log.note ? (
          <p className="max-w-2xl text-sm leading-relaxed whitespace-pre-line text-fg-muted">
            {log.note}
          </p>
        ) : null}
        {!compact && log.tags.length > 0 ? (
          <ul className="flex flex-wrap gap-1.5 pt-1">
            {log.tags.map((tag) => (
              <li key={tag}>
                <Link
                  href={`/${username}/tags/${encodeURIComponent(tag)}`}
                  className="inline-flex h-6 items-center rounded-sm bg-elevated px-2 text-xs text-fg-muted hover:text-fg"
                >
                  #{tag}
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
        {!compact && isOwn ? (
          <div className="pt-1">
            <LogActions
              fragranceId={f.id}
              today={today}
              log={{
                id: log.id,
                worn_on: log.worn_on,
                rating,
                note: log.note,
                occasion: log.occasion,
                tags: log.tags,
                is_private: log.is_private,
                worn_at: log.worn_at,
                weather: log.weather,
                temperature_c: log.temperature_c,
                feelings: log.feelings,
              }}
            />
          </div>
        ) : null}
      </div>
    </li>
  );
}
