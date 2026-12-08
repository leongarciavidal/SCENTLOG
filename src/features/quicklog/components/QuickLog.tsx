"use client";

import { useFormatter, useTranslations } from "next-intl";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";

import { FragranceArtwork } from "@/components/fragrance/FragranceArtwork";
import { buttonClasses } from "@/components/ui/Button";
import { RatingInput } from "@/features/diary/components/RatingInput";
import { deleteLog } from "@/features/logs/actions";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import {
  quickLog,
  quickLogStatus,
  quickSearch,
  type QuickLogResult,
  type QuickResult,
  type QuickStatus,
} from "../actions";
import { QUICKLOG_EVENT } from "../open";

type View =
  | { kind: "search" }
  | { kind: "form"; fragrance: QuickResult }
  | { kind: "done"; fragrance: QuickResult; logId: string; reviewSkipped: boolean };

const localToday = () => {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

/**
 * The Quick Log dialog. Mounted once (in the header) for signed-in users;
 * opened by any QuickLogButton, or by pressing "L" outside a text field.
 */
export function QuickLogDialog() {
  const t = useTranslations("QuickLog");
  const tf = useTranslations("Fragrance");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<QuickResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [active, setActive] = useState(0);
  const [view, setView] = useState<View>({ kind: "search" });
  const [status, setStatus] = useState<QuickStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const cache = useRef(new Map<string, QuickResult[]>());
  const lastRequest = useRef(0);

  const open = useCallback(() => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    setView({ kind: "search" });
    setError(null);
    dialog.showModal();
    // Select what was typed before so a new search replaces it.
    requestAnimationFrame(() => inputRef.current?.select());
  }, []);

  const close = useCallback(() => dialogRef.current?.close(), []);

  // Open from any trigger button, or with the "L" key.
  useEffect(() => {
    const onOpen = () => open();
    const onKey = (event: KeyboardEvent) => {
      if (
        event.key.toLowerCase() !== "l" ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.repeat ||
        isTyping(event.target) ||
        dialogRef.current?.open
      )
        return;
      event.preventDefault();
      open();
    };
    window.addEventListener(QUICKLOG_EVENT, onOpen);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(QUICKLOG_EVENT, onOpen);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Debounced, cached search, run from the input's change event. Late
  // answers to old queries are ignored.
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  function search(value: string) {
    setQuery(value);
    if (timer.current) clearTimeout(timer.current);
    const q = value.trim();
    const request = ++lastRequest.current;
    if (q.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    const cached = cache.current.get(q.toLowerCase());
    if (cached) {
      setResults(cached);
      setActive(0);
      setSearching(false);
      return;
    }
    setSearching(true);
    timer.current = setTimeout(async () => {
      const found = await quickSearch(q);
      cache.current.set(q.toLowerCase(), found);
      if (request !== lastRequest.current) return;
      setResults(found);
      setActive(0);
      setSearching(false);
    }, 140);
  }

  const errorMessage = (result: Extract<QuickLogResult, { ok: false }>) =>
    t(`errors.${result.error}`);

  function choose(fragrance: QuickResult) {
    setError(null);
    setStatus(null);
    setView({ kind: "form", fragrance });
    quickLogStatus(fragrance.id, localToday()).then(setStatus);
  }

  function submit(
    fragrance: QuickResult,
    input: { wornOn: string; rating: number | null; review: string },
  ) {
    setError(null);
    setPendingId(fragrance.id);
    startTransition(async () => {
      const result = await quickLog({ fragranceId: fragrance.id, ...input });
      setPendingId(null);
      if (!result.ok) {
        setError(errorMessage(result));
        return;
      }
      setView({
        kind: "done",
        fragrance,
        logId: result.logId,
        reviewSkipped: result.reviewSkipped,
      });
    });
  }

  /** One click: today, no rating, no review. */
  const logNow = (fragrance: QuickResult) =>
    submit(fragrance, { wornOn: localToday(), rating: null, review: "" });

  function onFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (view.kind !== "form") return;
    const data = new FormData(event.currentTarget);
    const rating = String(data.get("rating") ?? "");
    submit(view.fragrance, {
      wornOn: String(data.get("worn_on") ?? localToday()),
      rating: rating === "" ? null : Number(rating),
      review: String(data.get("review") ?? ""),
    });
  }

  function onSearchKey(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (!results.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => (index + 1) % results.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => (index - 1 + results.length) % results.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const fragrance = results[active];
      if (!fragrance) return;
      // Ctrl/⌘ + Enter logs straight away; Enter opens the details.
      if (event.metaKey || event.ctrlKey) logNow(fragrance);
      else choose(fragrance);
    }
  }

  function backToSearch() {
    setView({ kind: "search" });
    setError(null);
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function logAnother() {
    search("");
    backToSearch();
  }

  function undo(logId: string) {
    startTransition(async () => {
      await deleteLog(logId);
      backToSearch();
    });
  }

  const concentration = (f: QuickResult) =>
    [tf(`concentration.${f.concentration}`), f.release_year].filter(Boolean).join(" · ");

  return (
    <dialog
      ref={dialogRef}
      aria-label={t("title")}
      onClick={(event) => {
        // A click on the backdrop lands on the <dialog> itself.
        if (event.target === dialogRef.current) close();
      }}
      className="quicklog m-0 mx-auto mt-3 w-[calc(100%-1.5rem)] max-w-xl overflow-visible bg-transparent p-0 text-fg backdrop:bg-transparent sm:mt-[12vh]"
    >
      <div className="flex max-h-[calc(100dvh-1.5rem)] flex-col overflow-hidden rounded-xl border border-line-strong bg-surface/95 shadow-[0_24px_80px_-12px_rgb(0_0_0/0.55)] backdrop-blur-xl sm:max-h-[76vh]">
        {view.kind === "search" ? (
          <>
            <div className="flex items-center gap-3 border-b border-line px-4">
              <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 shrink-0 text-fg-faint">
                <circle
                  cx="11"
                  cy="11"
                  r="6.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                />
                <path
                  d="m16 16 4 4"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(event) => search(event.target.value)}
                onKeyDown={onSearchKey}
                placeholder={t("placeholder")}
                aria-label={t("placeholder")}
                role="combobox"
                aria-expanded={results.length > 0}
                aria-controls={listId}
                aria-activedescendant={results[active] ? `${listId}-${active}` : undefined}
                aria-autocomplete="list"
                autoComplete="off"
                spellCheck={false}
                className="h-14 min-w-0 flex-1 bg-transparent text-base text-fg placeholder:text-fg-faint focus:outline-none [&::-webkit-search-cancel-button]:hidden"
              />
              {searching ? (
                <span
                  aria-hidden="true"
                  className="size-4 shrink-0 animate-spin rounded-full border-2 border-line-strong border-t-accent"
                />
              ) : null}
              <kbd className="hidden rounded border border-line px-1.5 py-0.5 text-[0.6875rem] text-fg-faint sm:inline">
                Esc
              </kbd>
            </div>

            {error ? (
              <p role="alert" className="border-b border-line px-4 py-2.5 text-sm text-danger">
                {error}
              </p>
            ) : null}

            <ul
              id={listId}
              role="listbox"
              aria-label={t("results")}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5"
            >
              {results.map((fragrance, index) => (
                <li
                  key={fragrance.id}
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={index === active}
                  onMouseMove={() => setActive(index)}
                  onClick={() => choose(fragrance)}
                  className={cn(
                    "group flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 transition-colors duration-100",
                    index === active ? "bg-elevated" : "hover:bg-elevated/60",
                  )}
                >
                  <span className="w-10 shrink-0">
                    <FragranceArtwork
                      name={fragrance.name}
                      brand={fragrance.brand_name}
                      concentrationShort={fragrance.concentration.toUpperCase()}
                      year={fragrance.release_year}
                      imageUrl={fragrance.image_url}
                      familySlug={fragrance.family_slug}
                      size="thumb"
                    />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="eyebrow truncate">{fragrance.brand_name}</span>
                    <span className="truncate text-[0.9375rem] font-semibold text-fg">
                      {fragrance.name}
                    </span>
                    <span className="truncate text-xs text-fg-faint">
                      {concentration(fragrance)}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      logNow(fragrance);
                    }}
                    disabled={pending}
                    aria-label={t("logNowLabel", {
                      name: `${fragrance.brand_name} ${fragrance.name}`,
                    })}
                    className={cn(
                      buttonClasses(
                        index === active ? "primary" : "secondary",
                        "h-7 px-2.5 text-xs",
                        "sm",
                      ),
                      "press",
                    )}
                  >
                    {pendingId === fragrance.id ? (
                      <span className="size-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    ) : (
                      <span aria-hidden="true">+</span>
                    )}
                    {t("log")}
                  </button>
                </li>
              ))}
              {query.trim().length >= 2 && !searching && results.length === 0 ? (
                <li className="px-3 py-8 text-center text-sm text-fg-muted">
                  {t("noResults", { query: query.trim() })}
                </li>
              ) : null}
              {query.trim().length < 2 ? (
                <li className="px-3 py-6 text-center text-sm text-fg-faint">{t("hint")}</li>
              ) : null}
            </ul>

            <div className="hidden items-center gap-4 border-t border-line px-4 py-2 text-[0.6875rem] text-fg-faint sm:flex">
              <span>
                <kbd className="font-sans">↑↓</kbd> {t("keys.move")}
              </span>
              <span>
                <kbd className="font-sans">↵</kbd> {t("keys.details")}
              </span>
              <span>
                <kbd className="font-sans">Ctrl ↵</kbd> {t("keys.logNow")}
              </span>
              <span className="ml-auto">
                <kbd className="font-sans">L</kbd> {t("keys.open")}
              </span>
            </div>
          </>
        ) : view.kind === "form" ? (
          <QuickLogForm
            fragrance={view.fragrance}
            status={status}
            pending={pending}
            error={error}
            subtitle={concentration(view.fragrance)}
            onBack={backToSearch}
            onSubmit={onFormSubmit}
          />
        ) : (
          <div className="flex flex-col items-center gap-4 px-6 py-8 text-center" role="status">
            <span className="grid size-12 place-items-center rounded-full bg-accent/15 text-accent">
              <svg viewBox="0 0 24 24" className="quicklog-check size-6" aria-hidden="true">
                <path
                  d="M5 12.5l4.5 4.5L19 7.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <div className="flex flex-col gap-1">
              <p className="text-h3 font-semibold">{t("done")}</p>
              <p className="text-sm text-fg-muted">
                {view.fragrance.brand_name} · {view.fragrance.name}
              </p>
              {view.reviewSkipped ? (
                <p className="mt-1 text-xs text-fg-faint">{t("reviewSkipped")}</p>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                autoFocus
                onClick={logAnother}
                className={buttonClasses("primary", undefined, "sm")}
              >
                {t("another")}
              </button>
              <Link
                href={`/fragrances/${view.fragrance.slug}`}
                onClick={close}
                className={buttonClasses("secondary", undefined, "sm")}
              >
                {t("viewFragrance")}
              </Link>
              <button
                type="button"
                onClick={() => undo(view.logId)}
                disabled={pending}
                className="link-underline px-2 text-xs text-fg-muted"
              >
                {t("undo")}
              </button>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}

function QuickLogForm({
  fragrance,
  status,
  pending,
  error,
  subtitle,
  onBack,
  onSubmit,
}: {
  fragrance: QuickResult;
  status: QuickStatus | null;
  pending: boolean;
  error: string | null;
  subtitle: string;
  onBack: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const t = useTranslations("QuickLog");
  const format = useFormatter();
  const today = localToday();
  const submitRef = useRef<HTMLButtonElement>(null);

  return (
    <form onSubmit={onSubmit} className="flex min-h-0 flex-col" aria-label={t("formTitle")}>
      <div className="flex items-center gap-3 border-b border-line p-4">
        <button
          type="button"
          onClick={onBack}
          aria-label={t("back")}
          className="grid size-8 shrink-0 place-items-center rounded-md text-fg-muted hover:bg-elevated hover:text-fg"
        >
          <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
            <path
              d="M15 5l-7 7 7 7"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <span className="w-12 shrink-0">
          <FragranceArtwork
            name={fragrance.name}
            brand={fragrance.brand_name}
            concentrationShort={fragrance.concentration.toUpperCase()}
            year={fragrance.release_year}
            imageUrl={fragrance.image_url}
            familySlug={fragrance.family_slug}
            size="thumb"
          />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="eyebrow truncate">{fragrance.brand_name}</span>
          <span className="truncate text-h3 font-semibold">{fragrance.name}</span>
          <span className="truncate text-xs text-fg-faint">{subtitle}</span>
        </span>
      </div>

      <div className="flex min-h-0 flex-col gap-5 overflow-y-auto p-4 sm:p-5">
        {status?.loggedToday ? (
          <p className="rounded-md bg-elevated px-3 py-2 text-xs text-fg-muted">
            {t("alreadyToday")}
          </p>
        ) : null}

        <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
          <label className="flex flex-col gap-2">
            <span className="eyebrow">{t("date")}</span>
            <input
              type="date"
              name="worn_on"
              defaultValue={today}
              max={today}
              required
              className="h-10 rounded-md border border-line-strong bg-surface px-3 text-sm text-fg hover:border-fg-faint focus:border-accent focus:outline-none"
            />
          </label>
          <span className="text-xs text-fg-faint">
            {format.dateTime(new Date(), { weekday: "long", day: "numeric", month: "long" })}
          </span>
        </div>

        {/* Remounts once the user's current rating is known, to prefill it. */}
        <RatingInput
          key={status ? "known" : "loading"}
          name="rating"
          defaultValue={status?.rating ?? null}
        />

        {status?.hasReview ? (
          <p className="text-sm text-fg-muted">
            {t("hasReview")}{" "}
            <Link href={`/fragrances/${fragrance.slug}#review`} className="link-underline text-fg">
              {t("editReview")}
            </Link>
          </p>
        ) : (
          <label className="flex flex-col gap-2">
            <span className="eyebrow">
              {t("review")}{" "}
              <span className="font-normal text-fg-faint normal-case">· {t("optional")}</span>
            </span>
            <textarea
              name="review"
              maxLength={10000}
              rows={3}
              placeholder={t("reviewPlaceholder")}
              onKeyDown={(event) => {
                if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                  event.preventDefault();
                  submitRef.current?.click();
                }
              }}
              className="min-h-20 resize-y rounded-md border border-line-strong bg-surface px-3 py-2.5 text-sm leading-relaxed text-fg placeholder:text-fg-faint hover:border-fg-faint focus:border-accent focus:outline-none"
            />
          </label>
        )}

        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3">
        <span className="hidden text-[0.6875rem] text-fg-faint sm:inline">{t("optionalHint")}</span>
        <button
          ref={submitRef}
          type="submit"
          autoFocus
          disabled={pending}
          className={buttonClasses("primary", "ml-auto min-w-28")}
        >
          {pending ? (
            <span className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            <span aria-hidden="true">+</span>
          )}
          {t("save")}
        </button>
      </div>
    </form>
  );
}
