"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, useTransition } from "react";

import { FragranceArtwork } from "@/components/fragrance/FragranceArtwork";
import { Link, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import { instantSearch, type InstantResults } from "../actions";

const DEBOUNCE_MS = 180;

/**
 * Search as you type: fragrances, houses and notes, typo tolerant. Results
 * arrive after a short pause; a newer query always wins over a slower older
 * one. Enter opens the full catalogue search with the same words.
 */
export function DiscoverSearch() {
  const t = useTranslations("DiscoverSearch");
  const tf = useTranslations("Fragrance");
  const locale = useLocale();
  const router = useRouter();
  const id = useId();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<InstantResults | null>(null);
  const [searched, setSearched] = useState("");
  const [pending, startTransition] = useTransition();
  const latest = useRef(0);
  const panel = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    const ticket = ++latest.current;
    const timer = setTimeout(() => {
      startTransition(async () => {
        const next = await instantSearch(q);
        if (ticket !== latest.current) return;
        setResults(next);
        setSearched(q);
      });
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const q = query.trim();
  const open = q.length >= 2 && results !== null;
  const total = results
    ? results.fragrances.length + results.brands.length + results.notes.length
    : 0;

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Escape") {
      setQuery("");
      setResults(null);
      input.current?.focus();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const links = [...(panel.current?.querySelectorAll<HTMLAnchorElement>("a[data-result]") ?? [])];
    if (links.length === 0) return;
    event.preventDefault();
    const index = links.indexOf(document.activeElement as HTMLAnchorElement);
    const next =
      event.key === "ArrowDown"
        ? links[Math.min(index + 1, links.length - 1)]
        : index <= 0
          ? null
          : links[index - 1];
    if (next) next.focus();
    else input.current?.focus();
  }

  return (
    <div className="relative flex flex-col gap-3" onKeyDown={onKeyDown}>
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          if (q) router.push(`/fragrances?q=${encodeURIComponent(q)}`);
        }}
        className="group flex items-center gap-3 border-b-2 border-fg/80 pb-2 transition-colors focus-within:border-accent"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-5 shrink-0 text-fg-faint transition-colors group-focus-within:text-accent"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        >
          <circle cx="11" cy="11" r="6.5" />
          <path d="m20 20-4.2-4.2" strokeLinecap="round" />
        </svg>
        <label htmlFor={`${id}-q`} className="sr-only">
          {t("label")}
        </label>
        <input
          ref={input}
          id={`${id}-q`}
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            if (event.target.value.trim().length < 2) setResults(null);
          }}
          placeholder={t("placeholder")}
          autoComplete="off"
          spellCheck={false}
          aria-controls={open ? `${id}-results` : undefined}
          aria-describedby={`${id}-status`}
          className="min-w-0 flex-1 bg-transparent py-1 text-h3 text-fg placeholder:text-fg-faint focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        <span
          aria-hidden="true"
          className={cn(
            "size-1.5 shrink-0 rounded-full bg-accent transition-opacity",
            pending ? "animate-pulse opacity-100" : "opacity-0",
          )}
        />
      </form>
      <p id={`${id}-status`} className="sr-only" aria-live="polite">
        {open ? t("status", { count: total }) : ""}
      </p>

      {open ? (
        <div
          ref={panel}
          id={`${id}-results`}
          className={cn(
            "results-in flex flex-col gap-6 border border-line bg-surface p-4 sm:p-5",
            pending && "opacity-70 transition-opacity",
          )}
        >
          {total === 0 ? (
            <div className="flex flex-col gap-2 py-2">
              <p className="text-h3 text-fg-muted">{t("empty", { query: searched })}</p>
              <p className="text-sm text-fg-faint">{t("emptyHint")}</p>
            </div>
          ) : (
            <>
              {results.brands.length + results.notes.length > 0 ? (
                <ul className="flex flex-wrap gap-2">
                  {results.brands.map((brand) => (
                    <li key={brand.slug}>
                      <Link
                        data-result
                        href={`/brands/${brand.slug}`}
                        className="chip inline-flex items-center gap-2"
                      >
                        <span className="eyebrow text-fg-faint">{t("house")}</span>
                        {brand.name}
                        <span className="folio">{brand.fragrances}</span>
                      </Link>
                    </li>
                  ))}
                  {results.notes.map((note) => (
                    <li key={note.slug}>
                      <Link
                        data-result
                        href={`/fragrances?note=${note.slug}`}
                        className="chip inline-flex items-center gap-2"
                      >
                        <span className="eyebrow text-fg-faint">{t("note")}</span>
                        {(locale === "es" && note.name_es) || note.name_en}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
              {results.fragrances.length > 0 ? (
                <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
                  {results.fragrances.map((f) => (
                    <li key={f.slug}>
                      <Link
                        data-result
                        href={`/fragrances/${f.slug}`}
                        className="flex items-center gap-3 rounded-sm px-1 py-1.5 transition-colors hover:bg-elevated focus-visible:bg-elevated"
                      >
                        <span className="w-10 shrink-0">
                          <FragranceArtwork
                            name={f.name}
                            brand={f.brand_name}
                            concentrationShort={f.concentration.toUpperCase()}
                            year={f.release_year}
                            imageUrl={f.image_url}
                            familySlug={f.family_slug}
                            size="thumb"
                          />
                        </span>
                        <span className="flex min-w-0 flex-col">
                          <span className="eyebrow truncate">{f.brand_name}</span>
                          <span className="truncate text-sm font-semibold text-fg">{f.name}</span>
                          <span className="text-xs text-fg-faint">
                            {tf(`concentration.${f.concentration}`)}
                            {f.release_year ? ` · ${f.release_year}` : null}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
              <Link
                data-result
                href={`/fragrances?q=${encodeURIComponent(searched)}`}
                className="link-underline self-start text-sm text-fg-muted"
              >
                {t("all", { query: searched })}
              </Link>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
