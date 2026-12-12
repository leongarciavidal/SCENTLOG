"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useState, useTransition } from "react";

import { Button } from "@/components/ui/Button";
import { Field, TextAreaField } from "@/components/ui/Field";
import { searchFragrancesForList } from "@/features/lists/actions";
import { useRouter } from "@/i18n/navigation";
import type { ErrorCode } from "@/lib/forms";
import { cn } from "@/lib/utils";

import { saveLayering, type SaveLayeringResult } from "../actions";
import {
  evenSplit,
  LAYER_TONES,
  LAYERING_MAX_ITEMS,
  LAYERING_MIN_ITEMS,
  rebalance,
} from "../constants";
import { CompositionBar } from "./CompositionBar";

export type CreatorFragrance = { id: string; name: string; brand: string; concentration: string };

type Result = Awaited<ReturnType<typeof searchFragrancesForList>>[number];
type ErrorField = Extract<SaveLayeringResult, { ok: false }>["field"];

/** Scales shares back to a 100 % total after one is removed. */
function normalize(values: number[]): number[] {
  if (values.length === 0) return [];
  const total = values.reduce((a, b) => a + b, 0) || 1;
  const scaled = values.map((v) => Math.max(1, Math.round((v / total) * 100)));
  return rebalance(scaled, 0, scaled[0]);
}

/**
 * Three-step editor: pick 2–5 fragrances, set how much each weighs (sliders
 * that keep the total at 100 %), then name and describe the mix.
 */
export function LayeringCreator({
  layeringId = null,
  initial,
}: {
  layeringId?: string | null;
  initial?: {
    title?: string;
    description?: string;
    application?: string;
    isPublic?: boolean;
    items: (CreatorFragrance & { percentage?: number })[];
  };
}) {
  const t = useTranslations("Layering");
  const tErrors = useTranslations("Forms.errors");
  const router = useRouter();
  const ids = useId();
  const [items, setItems] = useState<CreatorFragrance[]>(
    () =>
      initial?.items.map(({ id, name, brand, concentration }) => ({
        id,
        name,
        brand,
        concentration,
      })) ?? [],
  );
  const [shares, setShares] = useState<number[]>(() => {
    const given = initial?.items.map((i) => i.percentage ?? 0) ?? [];
    return given.length > 0 && given.reduce((a, b) => a + b, 0) === 100
      ? given
      : evenSplit(given.length);
  });
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [application, setApplication] = useState(initial?.application ?? "");
  const [isPublic, setIsPublic] = useState(initial?.isPublic ?? true);
  const [error, setError] = useState<{ code: ErrorCode; field?: ErrorField } | null>(null);
  const [pending, startTransition] = useTransition();

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [searched, setSearched] = useState(false);

  // Debounced search: waits 250 ms after the last keystroke.
  useEffect(() => {
    if (query.trim().length < 2) return;
    const timer = setTimeout(async () => {
      setResults(await searchFragrancesForList(query));
      setSearched(true);
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const chosen = new Set(items.map((i) => i.id));
  const full = items.length >= LAYERING_MAX_ITEMS;
  const total = shares.reduce((a, b) => a + b, 0);

  const add = (result: Result) => {
    if (chosen.has(result.id) || full) return;
    const next = [
      ...items,
      {
        id: result.id,
        name: result.name,
        brand: result.brand.name,
        concentration: result.concentration,
      },
    ];
    setItems(next);
    setShares(evenSplit(next.length));
    setError(null);
  };
  const remove = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
    setShares(normalize(shares.filter((_, i) => i !== index)));
  };
  const setShare = (index: number, value: number) => {
    if (Number.isNaN(value)) return;
    setShares(rebalance(shares, index, value));
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await saveLayering(layeringId, {
        title,
        description,
        application,
        isPublic,
        items: items.map((item, i) => ({ fragranceId: item.id, percentage: shares[i] })),
      });
      if (result.ok) {
        router.push(`/layering/${result.id}`);
        router.refresh();
      } else {
        setError({ code: result.error as ErrorCode, field: result.field });
      }
    });
  };

  const parts = items.map((item, i) => ({
    key: item.id,
    label: `${item.brand} ${item.name}`,
    percentage: shares[i] ?? 0,
  }));
  const itemsError = error?.field === "items" ? error.code : undefined;
  const formError = error && !error.field ? error.code : undefined;

  return (
    <form onSubmit={submit} className="grid gap-10 lg:grid-cols-12 lg:gap-14" noValidate>
      <div className="flex flex-col gap-10 lg:col-span-7">
        {/* Step 1: pick */}
        <section className="flex flex-col gap-4" aria-labelledby={`${ids}-pick`}>
          <h2 id={`${ids}-pick`} className="section-title">
            {t("steps.pick")}
          </h2>
          <input
            type="search"
            value={query}
            disabled={full}
            onChange={(e) => {
              setQuery(e.target.value);
              if (e.target.value.trim().length < 2) {
                setResults([]);
                setSearched(false);
              }
            }}
            placeholder={
              full ? t("maxReached", { max: LAYERING_MAX_ITEMS }) : t("searchPlaceholder")
            }
            aria-label={t("searchLabel")}
            className="h-12 rounded-md border border-line-strong bg-surface px-4 text-fg placeholder:text-fg-faint focus:border-accent focus:ring-2 focus:ring-accent/25 focus:outline-none disabled:opacity-60"
          />
          {results.length > 0 && !full ? (
            <ul
              className="flex flex-col divide-y divide-line rounded-md border border-line"
              aria-label={t("searchLabel")}
            >
              {results.map((result) => (
                <li key={result.id} className="flex items-center justify-between gap-4 px-4 py-3">
                  <span className="min-w-0">
                    <span className="eyebrow mr-2">{result.brand.name}</span>
                    <span className="text-base">{result.name}</span>
                    <span className="ml-2 text-xs text-fg-faint">
                      {result.concentration.toUpperCase()}
                      {result.release_year ? ` · ${result.release_year}` : ""}
                    </span>
                  </span>
                  {chosen.has(result.id) ? (
                    <span className="text-xs text-fg-faint">{t("added")}</span>
                  ) : (
                    <Button size="sm" variant="secondary" onClick={() => add(result)}>
                      + {t("add")}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          ) : searched && query.trim().length >= 2 && !full ? (
            <p className="text-sm text-fg-faint">{t("noResults")}</p>
          ) : null}
        </section>

        {/* Step 2: mix */}
        <section className="flex flex-col gap-5" aria-labelledby={`${ids}-mix`}>
          <div className="flex items-baseline justify-between gap-4">
            <h2 id={`${ids}-mix`} className="section-title">
              {t("steps.mix")}
            </h2>
            {items.length >= 2 ? (
              <button
                type="button"
                onClick={() => setShares(evenSplit(items.length))}
                className="text-xs font-semibold tracking-[0.08em] text-fg-muted uppercase hover:text-accent"
              >
                {t("balance")}
              </button>
            ) : null}
          </div>
          {items.length === 0 ? (
            <p className="rounded-md border border-dashed border-line-strong px-4 py-6 text-sm text-fg-faint">
              {t("needMore", { min: LAYERING_MIN_ITEMS })}
            </p>
          ) : (
            <ol className="flex flex-col gap-3">
              {items.map((item, i) => {
                const label = `${item.brand} ${item.name}`;
                return (
                  <li
                    key={item.id}
                    className="flex flex-col gap-3 rounded-md border border-line bg-surface p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span className="flex min-w-0 items-baseline gap-3">
                        <span
                          aria-hidden="true"
                          className="size-3 shrink-0 translate-y-[1px] rounded-full"
                          style={{ backgroundColor: LAYER_TONES[i % LAYER_TONES.length] }}
                        />
                        <span className="min-w-0">
                          <span className="eyebrow mr-2">{item.brand}</span>
                          <span>{item.name}</span>
                          <span className="ml-2 text-xs text-fg-faint">
                            {item.concentration.toUpperCase()}
                          </span>
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => remove(i)}
                        className="shrink-0 text-xs text-fg-faint hover:text-danger"
                        aria-label={`${t("remove")}: ${label}`}
                      >
                        {t("remove")}
                      </button>
                    </div>
                    {items.length >= 2 ? (
                      <div className="flex items-center gap-4">
                        <input
                          type="range"
                          min={1}
                          max={99}
                          value={shares[i] ?? 0}
                          onChange={(e) => setShare(i, e.target.valueAsNumber)}
                          aria-label={t("share", { name: label })}
                          className="h-2 flex-1 cursor-pointer"
                          style={{ accentColor: LAYER_TONES[i % LAYER_TONES.length] }}
                        />
                        <span className="flex items-center gap-1">
                          <input
                            type="number"
                            min={1}
                            max={99}
                            value={shares[i] ?? 0}
                            onChange={(e) => setShare(i, e.target.valueAsNumber)}
                            aria-label={t("share", { name: label })}
                            className="h-9 w-16 rounded-md border border-line-strong bg-canvas px-2 text-right font-mono text-sm tabular-nums focus:border-accent focus:outline-none"
                          />
                          <span className="text-sm text-fg-muted">%</span>
                        </span>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          )}
          {items.length === 1 ? (
            <p className="text-sm text-fg-faint">{t("needMore", { min: LAYERING_MIN_ITEMS })}</p>
          ) : null}
          {itemsError ? <Alert>{tErrors(itemsError)}</Alert> : null}
        </section>

        {/* Step 3: name */}
        <section className="flex flex-col gap-6" aria-labelledby={`${ids}-name`}>
          <h2 id={`${ids}-name`} className="section-title">
            {t("steps.name")}
          </h2>
          <Field
            label={t("fields.title")}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t("fields.titlePlaceholder")}
            maxLength={80}
            required
            error={error?.field === "title" ? error.code : undefined}
          />
          <TextAreaField
            label={t("fields.description")}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t("fields.descriptionPlaceholder")}
            maxLength={1000}
            error={error?.field === "description" ? error.code : undefined}
          />
          <TextAreaField
            label={t("fields.application")}
            value={application}
            onChange={(e) => setApplication(e.target.value)}
            placeholder={t("fields.applicationPlaceholder")}
            maxLength={500}
            className="min-h-20"
            error={error?.field === "application" ? error.code : undefined}
          />
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="mt-1 size-4 accent-[var(--color-accent)]"
            />
            <span className="text-sm text-fg">{t("fields.isPublic")}</span>
          </label>
        </section>
      </div>

      {/* Live preview */}
      <aside className="lg:col-span-5">
        <div className="flex flex-col gap-6 rounded-md border border-line bg-surface p-6 lg:sticky lg:top-24">
          <div className="flex flex-col gap-2">
            <p className="eyebrow text-accent">{t("composition")}</p>
            <p className="text-h3 text-balance">{title.trim() || t("fields.titlePlaceholder")}</p>
          </div>
          {items.length > 0 ? (
            <CompositionBar parts={parts} label={t("composition")} legend size="lg" />
          ) : (
            <div className="h-4 rounded-full bg-elevated" aria-hidden="true" />
          )}
          <p
            className={cn(
              "font-mono text-xs tabular-nums",
              total === 100 || items.length < 2 ? "text-fg-faint" : "text-danger",
            )}
            aria-live="polite"
          >
            {t("total", { total: items.length ? total : 0 })}
          </p>
          <Button type="submit" disabled={pending || items.length < LAYERING_MIN_ITEMS}>
            {pending ? t("saving") : t("save")}
          </Button>
          {formError ? <Alert>{tErrors(formError)}</Alert> : null}
        </div>
      </aside>
    </form>
  );
}

function Alert({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded-sm border border-danger/40 bg-danger/10 px-3 py-2.5 text-sm text-fg"
    >
      {children}
    </p>
  );
}
