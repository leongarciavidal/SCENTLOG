import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";

import { getFetchLogs } from "@/features/journal/queries";
import type { Locale } from "@/i18n/routing";

export default async function LogsPage({ params }: PageProps<"/[locale]/admin/journal/logs">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, format, logs] = await Promise.all([
    getTranslations("JournalAdmin"),
    getFormatter(),
    getFetchLogs(),
  ]);

  if (logs.length === 0) {
    return <p className="font-serif text-h3 text-fg-muted italic">{t("noLogs")}</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[40rem] text-left text-sm">
        <thead className="text-xs tracking-[0.08em] text-fg-faint uppercase">
          <tr className="border-b border-line">
            <th className="py-2 pr-4 font-semibold">{t("logDate")}</th>
            <th className="py-2 pr-4 font-semibold">{t("logSource")}</th>
            <th className="py-2 pr-4 font-semibold">{t("logStatus")}</th>
            <th className="py-2 pr-4 text-right font-semibold">{t("logFound")}</th>
            <th className="py-2 pr-4 text-right font-semibold">{t("logNew")}</th>
            <th className="py-2 pr-4 text-right font-semibold">{t("logDuplicates")}</th>
            <th className="py-2 font-semibold">{t("logError")}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {logs.map((log) => (
            <tr key={log.id} className="align-top text-fg-muted">
              <td className="py-2 pr-4 whitespace-nowrap">
                {format.dateTime(new Date(log.started_at), {
                  dateStyle: "short",
                  timeStyle: "short",
                })}
              </td>
              <td className="py-2 pr-4">{log.source?.name ?? "—"}</td>
              <td className="py-2 pr-4">{log.status}</td>
              <td className="py-2 pr-4 text-right tabular-nums">{log.items_found}</td>
              <td className="py-2 pr-4 text-right tabular-nums">{log.items_new}</td>
              <td className="py-2 pr-4 text-right tabular-nums">{log.items_duplicate}</td>
              <td className="py-2 text-xs text-danger">{log.error ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
