"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/Button";

import { fillDemoRatings, type DemoFillResult } from "../actions";

/** Runs one batch of the demo rating generator (admins only). */
export function DemoFillForm() {
  const t = useTranslations("DemoAdmin");
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<DemoFillResult | null>(null);

  return (
    <form
      action={(fd) => startTransition(async () => setResult(await fillDemoRatings(fd)))}
      className="flex flex-wrap items-center gap-3"
    >
      <label htmlFor="demo-batch" className="text-sm text-fg-muted">
        {t("batchLabel")}
      </label>
      <select
        id="demo-batch"
        name="batch"
        defaultValue="200"
        className="h-9 rounded-md border border-line-strong bg-surface px-2 text-sm text-fg"
      >
        {[50, 200, 500, 1000].map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? t("running") : t("run")}
      </Button>
      <p role="status" className="text-sm text-fg-muted">
        {result
          ? result.ok
            ? t("added", { count: result.added })
            : t(`errors.${result.error}`)
          : null}
      </p>
    </form>
  );
}
