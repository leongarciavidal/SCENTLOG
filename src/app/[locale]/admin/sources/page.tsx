import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";

import { Container } from "@/components/ui/Container";
import { getCurrentProfile, requireUser } from "@/features/auth/session";
import { SourceRowEditor } from "@/features/sources/components/SourceRowEditor";
import {
  getSourceRows,
  getSourceSummary,
  SOURCE_FILTERS,
  type SourceFilter,
} from "@/features/sources/queries";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";

type Props = PageProps<"/[locale]/admin/sources">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "SourcesAdmin" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

/**
 * Internal panel for official fragrance sources: coverage, pending reviews,
 * links not found or broken, manual corrections. Admins only (404 otherwise);
 * the database checks is_admin() again on every change.
 */
export default async function SourcesAdminPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  await requireUser(locale, `/${locale}/admin/sources`);
  const profile = await getCurrentProfile();
  if (!profile?.is_admin) notFound();

  const sp = await searchParams;
  const filter: SourceFilter = SOURCE_FILTERS.includes(sp.filter as SourceFilter)
    ? (sp.filter as SourceFilter)
    : "pending";
  const search = typeof sp.q === "string" && sp.q.trim() ? sp.q.trim().slice(0, 80) : null;
  const page = Math.max(0, Number(sp.page) || 0);

  const [t, format, summary, list] = await Promise.all([
    getTranslations("SourcesAdmin"),
    getFormatter(),
    getSourceSummary(),
    getSourceRows(filter, search, page),
  ]);
  const pct = (n: number, d: number) =>
    d ? format.number(n / d, { style: "percent", maximumFractionDigits: 1 }) : "—";
  const counts: Record<SourceFilter, number> = {
    pending: summary.pending,
    not_found: summary.not_found,
    unresearched: summary.unresearched,
    broken: summary.broken,
    candidates: summary.candidates,
    verified: summary.verified,
  };
  const href = (f: SourceFilter, p = 0) =>
    `/admin/sources?filter=${f}${search ? `&q=${encodeURIComponent(search)}` : ""}${p ? `&page=${p}` : ""}`;

  return (
    <Container className="flex flex-col gap-10 py-10 sm:py-12">
      <div className="flex flex-col gap-2 border-b border-line pb-6">
        <p className="eyebrow text-accent">{t("eyebrow")}</p>
        <h1 className="text-h1">{t("title")}</h1>
        <p className="max-w-2xl text-secondary text-fg-muted">{t("intro")}</p>
      </div>

      {/* ------------------------------------------------------------ Coverage */}
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
        {[
          ["total", summary.total, null],
          ["verified", summary.verified, pct(summary.verified, summary.total)],
          ["pending", summary.pending, null],
          ["not_found", summary.not_found, null],
        ].map(([key, value, extra]) => (
          <div key={key as string} className="flex flex-col gap-1 border-t border-line pt-2">
            <dt className="eyebrow order-2 text-[0.625rem]">
              {t(`stats.${key as "total" | "verified" | "pending" | "not_found"}`)}
            </dt>
            <dd className="numeral order-1 text-h2 leading-none">
              {format.number(value as number)}
              {extra ? <span className="ml-2 text-sm text-fg-muted">{extra as string}</span> : null}
            </dd>
          </div>
        ))}
      </dl>

      {/* -------------------------------------------------------------- Filters */}
      <section className="flex flex-col gap-5" aria-labelledby="sources-list-title">
        <h2 id="sources-list-title" className="sr-only">
          {t("listTitle")}
        </h2>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <ul className="flex flex-wrap gap-2">
            {SOURCE_FILTERS.map((f) => (
              <li key={f}>
                <Link
                  href={href(f)}
                  aria-current={filter === f ? "page" : undefined}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-sm border px-3 py-1.5 text-sm",
                    filter === f
                      ? "border-accent text-fg"
                      : "border-line-strong text-fg-muted hover:text-fg",
                  )}
                >
                  {t(`filters.${f}`)}
                  <span className="text-xs text-fg-faint tabular-nums">{counts[f]}</span>
                </Link>
              </li>
            ))}
          </ul>
          <form className="flex gap-2" action="">
            <input type="hidden" name="filter" value={filter} />
            <label htmlFor="sources-q" className="sr-only">
              {t("search")}
            </label>
            <input
              id="sources-q"
              name="q"
              defaultValue={search ?? ""}
              placeholder={t("search")}
              className="h-9 w-56 rounded-md border border-line-strong bg-surface px-3 text-sm text-fg"
            />
          </form>
        </div>

        <p className="folio">{t("showing", { count: list.count })}</p>

        <ul className="flex flex-col divide-y divide-line border-y border-line">
          {list.rows.map((row) => (
            <li key={row.id} className="grid gap-3 py-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
              <div className="flex min-w-0 flex-col gap-1">
                <p className="eyebrow">{row.brand.name}</p>
                <Link href={`/fragrances/${row.slug}`} className="font-semibold hover:text-accent">
                  {row.name}{" "}
                  <span className="text-xs font-normal text-fg-faint uppercase">
                    {row.concentration}
                  </span>
                </Link>
                <p className="text-xs text-fg-muted">
                  {t(
                    `statuses.${(row.source_status ?? "unresearched") as "verified" | "pending" | "not_found" | "unresearched"}`,
                  )}
                  {row.source_kind
                    ? ` · ${t(`kinds.${row.source_kind as "official_product" | "official_catalog" | "authorized_retailer" | "third_party"}`)}`
                    : null}
                  {row.source_http_status !== null ? ` · HTTP ${row.source_http_status}` : null}
                  {row.source_checked_at
                    ? ` · ${t("checked", {
                        date: format.dateTime(new Date(row.source_checked_at), {
                          dateStyle: "medium",
                        }),
                      })}`
                    : null}
                </p>
                {row.source_url ? (
                  <a
                    href={row.source_url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="link-underline truncate text-xs"
                  >
                    {row.source_url}
                  </a>
                ) : null}
                {row.source_candidate_url ? (
                  <p className="truncate text-xs text-fg-muted">
                    {t("candidate")}:{" "}
                    <a
                      href={row.source_candidate_url}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="link-underline"
                    >
                      {row.source_candidate_url}
                    </a>
                  </p>
                ) : null}
                {row.source_note ? (
                  <p className="text-xs text-fg-faint">{row.source_note}</p>
                ) : null}
              </div>
              <SourceRowEditor
                fragranceId={row.id}
                slug={row.slug}
                url={row.source_url}
                status={row.source_status}
                kind={row.source_kind}
                candidate={row.source_candidate_url}
              />
            </li>
          ))}
        </ul>

        {list.count > list.size ? (
          <nav className="flex items-center gap-4 text-sm" aria-label={t("pages")}>
            {page > 0 ? (
              <Link href={href(filter, page - 1)} className="link-underline">
                ← {t("previous")}
              </Link>
            ) : null}
            <span className="folio">
              {page + 1} / {Math.ceil(list.count / list.size)}
            </span>
            {(page + 1) * list.size < list.count ? (
              <Link href={href(filter, page + 1)} className="link-underline">
                {t("next")} →
              </Link>
            ) : null}
          </nav>
        ) : null}
      </section>

      {/* ------------------------------------------------------------- Brands */}
      <section className="flex flex-col gap-4" aria-labelledby="sources-brands-title">
        <h2 id="sources-brands-title" className="section-title rule-title">
          {t("brandsTitle")}
        </h2>
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-fg-faint">
            <tr>
              <th className="py-2 font-medium">{t("brand")}</th>
              <th className="py-2 text-right font-medium">{t("stats.total")}</th>
              <th className="py-2 text-right font-medium">{t("stats.verified")}</th>
              <th className="py-2 text-right font-medium">%</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {summary.brands.map((b) => (
              <tr key={b.slug}>
                <td className="py-1.5">{b.name}</td>
                <td className="py-1.5 text-right tabular-nums">{b.total}</td>
                <td className="py-1.5 text-right tabular-nums">{b.verified}</td>
                <td className="py-1.5 text-right tabular-nums">{pct(b.verified, b.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </Container>
  );
}
