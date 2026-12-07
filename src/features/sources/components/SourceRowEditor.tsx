"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/Button";

import { recheckSource, saveSource, sourceDecision, type SourceActionResult } from "../actions";

/** Inline admin controls for one fragrance's official source. */
export function SourceRowEditor({
  fragranceId,
  slug,
  url,
  status,
  kind,
  candidate,
}: {
  fragranceId: string;
  slug: string;
  url: string | null;
  status: string | null;
  kind: string | null;
  candidate: string | null;
}) {
  const t = useTranslations("SourcesAdmin");
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<SourceActionResult | null>(null);

  const run = (action: (fd: FormData) => Promise<SourceActionResult>, fd: FormData) =>
    startTransition(async () => setResult(await action(fd)));

  const base = () => {
    const fd = new FormData();
    fd.set("fragranceId", fragranceId);
    fd.set("slug", slug);
    return fd;
  };

  return (
    <div className="flex flex-col gap-2">
      <form
        action={(fd) => run(saveSource, fd)}
        className="flex flex-col gap-2 sm:flex-row sm:items-center"
      >
        <input type="hidden" name="fragranceId" value={fragranceId} />
        <input type="hidden" name="slug" value={slug} />
        <label className="sr-only" htmlFor={`url-${fragranceId}`}>
          {t("urlLabel")}
        </label>
        <input
          id={`url-${fragranceId}`}
          name="url"
          type="url"
          inputMode="url"
          defaultValue={url ?? ""}
          placeholder="https://"
          className="h-8 min-w-0 flex-1 rounded-md border border-line-strong bg-surface px-2 text-xs text-fg"
        />
        <label className="sr-only" htmlFor={`status-${fragranceId}`}>
          {t("statusLabel")}
        </label>
        <select
          id={`status-${fragranceId}`}
          name="status"
          defaultValue={status ?? "verified"}
          className="h-8 rounded-md border border-line-strong bg-surface px-2 text-xs text-fg"
        >
          <option value="verified">{t("statuses.verified")}</option>
          <option value="pending">{t("statuses.pending")}</option>
          <option value="not_found">{t("statuses.not_found")}</option>
        </select>
        <label className="sr-only" htmlFor={`kind-${fragranceId}`}>
          {t("kindLabel")}
        </label>
        <select
          id={`kind-${fragranceId}`}
          name="kind"
          defaultValue={kind && kind !== "third_party" ? kind : "official_product"}
          className="h-8 rounded-md border border-line-strong bg-surface px-2 text-xs text-fg"
        >
          <option value="official_product">{t("kinds.official_product")}</option>
          <option value="official_catalog">{t("kinds.official_catalog")}</option>
          <option value="authorized_retailer">{t("kinds.authorized_retailer")}</option>
        </select>
        <Button type="submit" size="sm" disabled={pending}>
          {t("save")}
        </Button>
      </form>
      <div className="flex flex-wrap gap-2">
        {url ? (
          <Button
            size="sm"
            variant="secondary"
            disabled={pending}
            onClick={() => {
              const fd = base();
              fd.set("url", url);
              run(recheckSource, fd);
            }}
          >
            {t("recheck")}
          </Button>
        ) : null}
        {candidate ? (
          <>
            <Button
              size="sm"
              variant="secondary"
              disabled={pending}
              onClick={() => {
                const fd = base();
                fd.set("action", "accept_candidate");
                run(sourceDecision, fd);
              }}
            >
              {t("acceptCandidate")}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={pending}
              onClick={() => {
                const fd = base();
                fd.set("action", "dismiss_candidate");
                run(sourceDecision, fd);
              }}
            >
              {t("dismissCandidate")}
            </Button>
          </>
        ) : null}
        <Button
          size="sm"
          variant="ghost"
          disabled={pending}
          onClick={() => {
            const fd = base();
            fd.set("action", "retry");
            run(sourceDecision, fd);
          }}
        >
          {t("retry")}
        </Button>
      </div>
      <p role="status" className="text-xs text-fg-muted">
        {result
          ? result.ok
            ? (result.message ?? t("saved"))
            : t(`errors.${result.error as "forbidden" | "invalid" | "url"}`)
          : null}
      </p>
    </div>
  );
}
