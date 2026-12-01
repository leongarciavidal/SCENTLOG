"use client";

import { useTranslations } from "next-intl";
import { useActionState, useEffect, useState, useTransition } from "react";

import { FormAlert } from "@/components/ui/FormAlert";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { searchFragrancesForList } from "@/features/lists/actions";
import { initialFormState } from "@/lib/forms";
import { cn } from "@/lib/utils";

import { saveFavorites } from "../actions";

export type Pick = { id: string; name: string; concentration: string; brand: { name: string } };

/**
 * Top-four editor: search the whole catalogue (or pick from the collection),
 * reorder with arrows, remove or replace. Saves through saveFavorites.
 */
export function FavoritesPicker({
  initial,
  collection,
}: {
  initial: (Pick | null)[];
  collection: Pick[];
}) {
  const t = useTranslations("Favorites");
  const [state, action] = useActionState(saveFavorites, initialFormState);
  const [slots, setSlots] = useState<(Pick | null)[]>(() =>
    [0, 1, 2, 3].map((i) => initial[i] ?? null),
  );
  const [target, setTarget] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Pick[]>([]);
  const [searching, startSearch] = useTransition();

  useEffect(() => {
    if (query.trim().length < 2) return;
    const id = setTimeout(() => {
      startSearch(async () => setResults(await searchFragrancesForList(query)));
    }, 250);
    return () => clearTimeout(id);
  }, [query]);

  const chosen = new Set(slots.filter(Boolean).map((s) => s!.id));

  function place(pick: Pick) {
    setSlots((current) => {
      const next = [...current];
      const existing = next.findIndex((s) => s?.id === pick.id);
      if (existing !== -1) next[existing] = null;
      const index = target ?? next.findIndex((s) => s === null);
      next[index === -1 ? 3 : index] = pick;
      return next;
    });
    setTarget(null);
  }

  function move(index: number, delta: number) {
    setSlots((current) => {
      const next = [...current];
      const other = index + delta;
      [next[index], next[other]] = [next[other], next[index]];
      return next;
    });
  }

  const options = (query.trim().length >= 2 ? results : collection).filter(
    (p) => !chosen.has(p.id),
  );

  return (
    <form action={action} className="flex flex-col gap-8">
      <FormAlert state={state} />

      <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {slots.map((slot, index) => (
          <li key={index}>
            <input type="hidden" name={`position-${index + 1}`} value={slot?.id ?? ""} />
            <div
              className={cn(
                "flex aspect-[4/5] flex-col justify-between rounded-md border p-3",
                target === index ? "border-accent bg-accent/5" : "border-line-strong bg-surface",
                !slot && "border-dashed",
              )}
            >
              <span className="text-meta font-semibold tracking-[0.12em] text-fg-faint uppercase">
                {t("slot", { position: index + 1 })}
              </span>
              {slot ? (
                <span className="flex flex-col gap-1">
                  <span className="truncate text-[0.625rem] font-semibold tracking-[0.12em] text-fg-faint uppercase">
                    {slot.brand.name}
                  </span>
                  <span className="font-serif text-lg leading-tight">{slot.name}</span>
                  <span className="text-xs text-fg-faint">{slot.concentration.toUpperCase()}</span>
                </span>
              ) : (
                <span className="font-serif text-h3 text-fg-faint">{t("empty")}</span>
              )}
              <span className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
                <button
                  type="button"
                  onClick={() => setTarget(target === index ? null : index)}
                  className="text-fg-muted hover:text-accent"
                  aria-pressed={target === index}
                >
                  {slot ? t("replace") : t("choose")}
                </button>
                {slot ? (
                  <button
                    type="button"
                    onClick={() => setSlots((c) => c.map((s, i) => (i === index ? null : s)))}
                    className="text-fg-muted hover:text-danger"
                    aria-label={t("removeLabel", { name: slot.name })}
                  >
                    {t("remove")}
                  </button>
                ) : null}
                {index > 0 ? (
                  <button
                    type="button"
                    onClick={() => move(index, -1)}
                    className="text-fg-muted hover:text-fg"
                    aria-label={t("moveLeft", { position: index + 1 })}
                  >
                    ←
                  </button>
                ) : null}
                {index < 3 ? (
                  <button
                    type="button"
                    onClick={() => move(index, 1)}
                    className="text-fg-muted hover:text-fg"
                    aria-label={t("moveRight", { position: index + 1 })}
                  >
                    →
                  </button>
                ) : null}
              </span>
            </div>
          </li>
        ))}
      </ol>

      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-2">
          <span className="eyebrow">
            {target === null ? t("searchLabel") : t("searchFor", { position: target + 1 })}
          </span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("searchPlaceholder")}
            autoComplete="off"
            className="h-10 rounded-sm border border-line-strong bg-elevated px-3 text-sm text-fg placeholder:text-fg-faint hover:border-fg-faint focus:border-accent focus:outline-none"
          />
        </label>
        <p className="text-xs text-fg-faint" aria-live="polite">
          {query.trim().length >= 2
            ? searching
              ? t("searching")
              : t("results", { count: options.length })
            : t("fromCollection")}
        </p>
        <ul className="flex max-h-80 flex-col divide-y divide-line overflow-y-auto rounded-md border border-line">
          {options.map((pick) => (
            <li key={pick.id}>
              <button
                type="button"
                onClick={() => place(pick)}
                className="flex w-full items-center justify-between gap-4 px-3 py-2.5 text-left hover:bg-elevated"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm text-fg">
                    {pick.brand.name} — {pick.name}
                  </span>
                  <span className="text-xs text-fg-faint">{pick.concentration.toUpperCase()}</span>
                </span>
                <span className="shrink-0 text-xs text-accent">{t("add")}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <SubmitButton className="self-start">{t("save")}</SubmitButton>
    </form>
  );
}
