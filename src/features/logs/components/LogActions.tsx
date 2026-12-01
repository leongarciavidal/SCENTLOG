"use client";

import { useTranslations } from "next-intl";
import { useTransition } from "react";

import { deleteLog } from "../actions";
import { LogForm, type EditableLog } from "./LogForm";

/** Owner-only edit (inline) and delete controls for one diary log. */
export function LogActions({
  fragranceId,
  log,
  today,
}: {
  fragranceId: string;
  log: EditableLog;
  today: string;
}) {
  const t = useTranslations("Logs");
  const [pending, startTransition] = useTransition();
  return (
    <details className="group w-full">
      <summary className="flex cursor-pointer list-none items-center gap-4 text-xs text-fg-faint [&::-webkit-details-marker]:hidden">
        <span className="hover:text-fg">{t("edit")}</span>
        <button
          type="button"
          disabled={pending}
          onClick={(event) => {
            event.preventDefault();
            if (!window.confirm(t("deleteConfirm"))) return;
            startTransition(async () => {
              await deleteLog(log.id);
            });
          }}
          className="hover:text-danger"
        >
          {t("delete")}
        </button>
      </summary>
      <LogForm fragranceId={fragranceId} log={log} today={today} compact />
    </details>
  );
}
