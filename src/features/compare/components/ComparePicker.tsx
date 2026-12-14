"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, useTransition } from "react";

import { FragranceArtwork } from "@/components/fragrance/FragranceArtwork";
import { quickSearch, type QuickResult } from "@/features/quicklog/actions";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import { compareHref } from "../params";

const DEBOUNCE_MS = 180;

/**
 * Adds a fragrance to the comparison: the same typo-tolerant search as the
 * quick log. Fragrances already in the comparison are shown but cannot be
 * picked again, so a comparison never holds duplicates.
 */
export function ComparePicker({
  slugs,
  ids,
  autoFocus = false,
  className,
}: {
  slugs: string[];
  ids: string[];
  autoFocus?: boolean;
  className?: string;
}) {
  const t = useTranslations("Compare");
  const router = useRouter();
  const listId = useId();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<QuickResult[] | null>(null);
  const [active, setActive] = useState(0);
  const [pending, startTransition] = useTransition();
  const [navigating, startNavigation] = useTransition();
  const ticket = useRef(0);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    const mine = ++ticket.current;
    const timer = setTimeout(() => {
      startTransition(async () => {
        const next = await quickSearch(q);
        if (mine !== ticket.current) return;
        setResults(next);
        setActive(0);
      });
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const taken = new Set(ids);
  const open = query.trim().length >= 2 && results !== null;

  function add(result: QuickResult) {
    if (taken.has(result.id) || slugs.includes(result.slug)) return;
    setQuery("");
    setResults(null);
    startNavigation(() => router.push(compareHref([...slugs, result.slug]), { scroll: false }));
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!results?.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((i) => (i + 1) % results.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => (i - 1 + results.length) % results.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      add(results[active]);
    } else if (event.key === "Escape") {
      setQuery("");
      setResults(null);
    }
  }

  return (
    <div className={cn("relative", className)}>
      <label className="flex flex-col gap-2">
        <span className="eyebrow">{t("addLabel")}</span>
        <input
          type="search"
          value={query}
          autoFocus={autoFocus}
          onChange={(e) => {
            setQuery(e.target.value);
            if (e.target.value.trim().length < 2) setResults(null);
          }}
          onKeyDown={onKeyDown}
          placeholder={t("addPlaceholder")}
          role="combobox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={open && results?.length ? `${listId}-${active}` : undefined}
          aria-busy={pending || navigating}
          className="h-12 w-full rounded-md border border-line-strong bg-surface px-4 text-body text-fg placeholder:text-fg-faint focus:border-accent focus:outline-none"
        />
      </label>
      {open ? (
        <ul
          id={listId}
          role="listbox"
          aria-label={t("addLabel")}
          className="absolute inset-x-0 top-full z-30 mt-2 max-h-[22rem] overflow-y-auto rounded-md border border-line bg-elevated p-1 shadow-xl"
        >
          {results.length === 0 ? (
            <li className="px-3 py-4 text-sm text-fg-muted">{t("noResults")}</li>
          ) : (
            results.map((r, i) => {
              const already = taken.has(r.id);
              return (
                <li
                  key={r.id}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  aria-disabled={already}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    add(r);
                  }}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded px-2 py-2",
                    i === active && !already && "bg-surface",
                    already && "cursor-not-allowed opacity-55",
                  )}
                >
                  <FragranceArtwork
                    name={r.name}
                    brand={r.brand_name}
                    concentrationShort={r.concentration.toUpperCase()}
                    year={r.release_year}
                    imageUrl={r.image_url}
                    familySlug={r.family_slug}
                    size="thumb"
                    className="w-9 shrink-0"
                  />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-medium text-fg">{r.name}</span>
                    <span className="truncate text-xs text-fg-muted">
                      {r.brand_name} · {r.concentration.toUpperCase()}
                      {r.release_year ? ` · ${r.release_year}` : ""}
                    </span>
                  </span>
                  {already ? (
                    <span className="ml-auto shrink-0 text-xs text-fg-faint">{t("already")}</span>
                  ) : null}
                </li>
              );
            })
          )}
        </ul>
      ) : null}
    </div>
  );
}
