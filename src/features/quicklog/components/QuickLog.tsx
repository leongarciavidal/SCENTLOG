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
import { WearDetailsFields } from "@/features/logs/components/WearDetailsFields";
import { OCCASIONS } from "@/features/logs/constants";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import {
  quickAddToCollection,
  quickLog,
  quickLogStatus,
  quickSearch,
  undoQuickCollection,
  type QuickCollectionResult,
  type QuickLogResult,
  type QuickResult,
  type QuickStatus,
} from "../actions";
import { QUICKLOG_EVENT, takeQuickLogRequest } from "../open";

/** What the form does: put it in the collection, log a wear, or both. */
export type QuickMode = "collect" | "log" | "both";

type CollectionChange = Extract<QuickCollectionResult, { ok: true }>;

type View =
  | { kind: "search" }
  | { kind: "form"; fragrance: QuickResult }
  | {
      kind: "done";
      fragrance: QuickResult;
      mode: QuickMode;
      logId: string | null;
      reviewSkipped: boolean;
      collection: CollectionChange | null;
    };

type LogInput = {
  wornOn: string;
  rating: number | null;
  review: string;
  details?: {
    worn_at: string;
    weather: string;
    temperature_c: string;
    feelings: string[];
    occasion: string;
  };
  share?: boolean;
};

const localToday = () => {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

/**
 * The Quick Log dialog. Mounted once (in the header) for signed-in users;
 * opened by any QuickLogButton, or by pressing "L" outside a text field.
 */
export function QuickLogDialog({ username }: { username: string }) {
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
  // Collection changes made in this dialog, so cached results stay right.
  const [ownedNow, setOwnedNow] = useState<Record<string, boolean>>({});
  const isOwned = (fragrance: QuickResult) => ownedNow[fragrance.id] ?? fragrance.owned;
  const markOwned = (id: string, owned: boolean) =>
    setOwnedNow((current) => ({ ...current, [id]: owned }));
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

  // Open from any trigger button or the "L" key (see QuickLogLazy).
  useEffect(() => {
    const onOpen = () => {
      takeQuickLogRequest();
      open();
    };
    window.addEventListener(QUICKLOG_EVENT, onOpen);
    // A trigger pressed while this code was still loading.
    if (takeQuickLogRequest()) open();
    return () => window.removeEventListener(QUICKLOG_EVENT, onOpen);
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

  const errorMessage = (
    result: Extract<QuickLogResult, { ok: false }> | Extract<QuickCollectionResult, { ok: false }>,
  ) => t(`errors.${result.error}`);

  function choose(fragrance: QuickResult) {
    setError(null);
    setStatus(null);
    setView({ kind: "form", fragrance });
    quickLogStatus(fragrance.id, localToday()).then((found) => {
      setStatus(found);
      if (found.signedIn) markOwned(fragrance.id, found.entryStatus === "owned");
    });
  }

  // One request at a time: a double click never writes twice. (A ref, not
  // state: the second click of a double click arrives before a re-render.)
  const inFlight = useRef(false);

  function submit(fragrance: QuickResult, mode: QuickMode, input: LogInput | null) {
    if (inFlight.current) return;
    inFlight.current = true;
    setError(null);
    setPendingId(fragrance.id);
    startTransition(async () => {
      try {
        await run(fragrance, mode, input);
      } finally {
        inFlight.current = false;
        setPendingId(null);
      }
    });
  }

  async function run(fragrance: QuickResult, mode: QuickMode, input: LogInput | null) {
    if (mode === "collect" || !input) {
      const result = await quickAddToCollection(fragrance.id);
      if (!result.ok) {
        setError(errorMessage(result));
        return;
      }
      markOwned(fragrance.id, true);
      setView({
        kind: "done",
        fragrance,
        mode: "collect",
        logId: null,
        reviewSkipped: false,
        collection: result,
      });
      return;
    }
    const result = await quickLog({
      fragranceId: fragrance.id,
      ...input,
      addToCollection: mode === "both",
      requestId: crypto.randomUUID(),
    });
    if (!result.ok) {
      setError(errorMessage(result));
      return;
    }
    if (result.collection) markOwned(fragrance.id, true);
    setView({
      kind: "done",
      fragrance,
      mode,
      logId: result.logId,
      reviewSkipped: result.reviewSkipped,
      collection: result.collection ? { ok: true, ...result.collection } : null,
    });
  }

  /** One click: a wear today, no rating, no review. */
  const logNow = (fragrance: QuickResult) =>
    submit(fragrance, "log", { wornOn: localToday(), rating: null, review: "" });

  /** One click: into the collection (no wear logged). */
  const collectNow = (fragrance: QuickResult) => submit(fragrance, "collect", null);

  function onFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (view.kind !== "form") return;
    const data = new FormData(event.currentTarget);
    const picked = String(data.get("mode") ?? "log");
    const mode: QuickMode = picked === "collect" || picked === "both" ? picked : "log";
    if (mode === "collect") {
      submit(view.fragrance, "collect", null);
      return;
    }
    const rating = String(data.get("rating") ?? "");
    submit(view.fragrance, mode, {
      wornOn: String(data.get("worn_on") ?? localToday()),
      rating: rating === "" ? null : Number(rating),
      review: String(data.get("review") ?? ""),
      details: {
        worn_at: String(data.get("worn_at") ?? ""),
        weather: String(data.get("weather") ?? ""),
        temperature_c: String(data.get("temperature_c") ?? ""),
        feelings: data.getAll("feelings").map(String),
        occasion: String(data.get("occasion") ?? ""),
      },
      share: data.get("share") === "on",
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
      // Ctrl/⌘ + Enter logs a wear straight away, Shift + Enter adds it to
      // the collection; Enter opens the options.
      if (event.metaKey || event.ctrlKey) logNow(fragrance);
      else if (event.shiftKey) {
        if (!isOwned(fragrance)) collectNow(fragrance);
      } else choose(fragrance);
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

  function undo(done: Extract<View, { kind: "done" }>) {
    startTransition(async () => {
      if (done.logId) await deleteLog(done.logId);
      if (done.collection && !done.collection.alreadyOwned) {
        const undone = await undoQuickCollection(done.fragrance.id, done.collection.previousStatus);
        if (undone.ok) markOwned(done.fragrance.id, done.collection.previousStatus === "owned");
      }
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
      className="quicklog m-0 mx-auto mt-3 w-[calc(100%-1.5rem)] max-w-xl overflow-visible bg-transparent p-0 text-fg sm:mt-[12vh]"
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
                  {isOwned(fragrance) ? (
                    <span
                      title={t("inCollection")}
                      className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-2 text-[0.6875rem] font-medium text-accent"
                    >
                      <CheckIcon className="size-3.5" />
                      <span className="sr-only sm:not-sr-only">{t("inCollection")}</span>
                      <span className="sr-only">
                        {t("inCollectionLabel", {
                          name: `${fragrance.brand_name} ${fragrance.name}`,
                        })}
                      </span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        collectNow(fragrance);
                      }}
                      disabled={pending}
                      aria-label={t("collectNowLabel", {
                        name: `${fragrance.brand_name} ${fragrance.name}`,
                      })}
                      title={t("modes.collect")}
                      className={cn(
                        buttonClasses("ghost", "h-7 shrink-0 px-2 text-xs", "sm"),
                        "press",
                      )}
                    >
                      <BookmarkPlusIcon className="size-3.5" />
                      <span className="hidden sm:inline">{t("collect")}</span>
                    </button>
                  )}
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
              <span>
                <kbd className="font-sans">⇧ ↵</kbd> {t("keys.collectNow")}
              </span>
              <span className="ml-auto">
                <kbd className="font-sans">L</kbd> {t("keys.open")}
              </span>
            </div>
          </>
        ) : view.kind === "form" ? (
          <QuickLogForm
            fragrance={view.fragrance}
            owned={isOwned(view.fragrance)}
            status={status}
            pending={pending}
            error={error}
            subtitle={concentration(view.fragrance)}
            onBack={backToSearch}
            onSubmit={onFormSubmit}
          />
        ) : (
          <QuickLogDone
            done={view}
            username={username}
            pending={pending}
            onAnother={logAnother}
            onClose={close}
            onUndo={() => undo(view)}
          />
        )}
      </div>
    </dialog>
  );
}

const MODES: QuickMode[] = ["collect", "log", "both"];

function QuickLogForm({
  fragrance,
  owned,
  status,
  pending,
  error,
  subtitle,
  onBack,
  onSubmit,
}: {
  fragrance: QuickResult;
  owned: boolean;
  status: QuickStatus | null;
  pending: boolean;
  error: string | null;
  subtitle: string;
  onBack: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const t = useTranslations("QuickLog");
  const tl = useTranslations("Logs");
  const format = useFormatter();
  const today = localToday();
  const submitRef = useRef<HTMLButtonElement>(null);
  const [picked, setPicked] = useState<QuickMode>("log");
  // Already in the collection: only logging a wear is left.
  const mode: QuickMode = owned ? "log" : picked;
  const logs = mode !== "collect";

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
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="eyebrow truncate">{fragrance.brand_name}</span>
          <span className="truncate text-h3 font-semibold">{fragrance.name}</span>
          <span className="truncate text-xs text-fg-faint">{subtitle}</span>
        </span>
        {owned ? (
          <span className="quicklog-pop hidden shrink-0 items-center gap-1 rounded-full border border-accent/40 bg-accent/10 px-2.5 py-1 text-[0.6875rem] font-medium text-accent sm:inline-flex">
            <CheckIcon className="size-3" />
            {t("inCollection")}
          </span>
        ) : null}
      </div>

      <div className="flex min-h-0 flex-col gap-5 overflow-y-auto p-4 sm:p-5">
        <fieldset className="flex flex-col gap-2">
          <legend className="eyebrow mb-2">{t("chooseAction")}</legend>
          <div className="grid grid-cols-3 gap-1 rounded-lg border border-line bg-elevated/40 p-1">
            {MODES.map((option) => {
              const blocked = owned && option !== "log";
              const showOwned = owned && option === "collect";
              return (
                <label
                  key={option}
                  className={cn(
                    "relative flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 py-2 text-center text-xs font-medium transition-[background-color,color,box-shadow] duration-150 sm:text-sm",
                    "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent",
                    mode === option
                      ? "bg-surface text-fg shadow-[0_1px_0_0_rgb(255_255_255/0.04),0_2px_8px_-2px_rgb(0_0_0/0.35)] ring-1 ring-line-strong"
                      : "text-fg-muted hover:text-fg",
                    blocked && "cursor-not-allowed opacity-60 hover:text-fg-muted",
                    showOwned && "text-accent opacity-100 hover:text-accent",
                  )}
                >
                  <input
                    type="radio"
                    name="mode"
                    value={option}
                    checked={mode === option}
                    disabled={blocked}
                    onChange={() => setPicked(option)}
                    className="sr-only"
                  />
                  {showOwned ? (
                    <CheckIcon className="size-3.5 shrink-0" />
                  ) : option === "collect" ? (
                    <BookmarkPlusIcon className="size-3.5 shrink-0" />
                  ) : option === "log" ? (
                    <span aria-hidden="true">+</span>
                  ) : null}
                  <span>{showOwned ? t("inCollection") : t(`modes.${option}`)}</span>
                </label>
              );
            })}
          </div>
          <p key={mode} className="quicklog-reveal text-xs text-fg-faint">
            {owned ? t("inCollectionHint") : t(`modeHints.${mode}`)}
          </p>
        </fieldset>

        {logs ? (
          <div className="quicklog-reveal flex flex-col gap-5">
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
                <Link
                  href={`/fragrances/${fragrance.slug}#review`}
                  className="link-underline text-fg"
                >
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

            <label className="flex flex-col gap-2">
              <span className="eyebrow">{tl("occasion")}</span>
              <select
                name="occasion"
                defaultValue=""
                className="h-10 rounded-md border border-line-strong bg-surface px-3 text-sm text-fg hover:border-fg-faint focus:border-accent focus:outline-none"
              >
                <option value="">{tl("noOccasion")}</option>
                {OCCASIONS.map((code) => (
                  <option key={code} value={code}>
                    {tl(`occasions.${code}`)}
                  </option>
                ))}
              </select>
            </label>

            <WearDetailsFields />

            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                name="share"
                className="mt-0.5 size-4 accent-[var(--color-accent)]"
              />
              <span className="flex flex-col gap-0.5">
                <span className="text-sm text-fg">{tl("share")}</span>
                <span className="text-xs text-fg-faint">{tl("shareHint")}</span>
              </span>
            </label>
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3">
        {logs ? (
          <span className="hidden text-[0.6875rem] text-fg-faint sm:inline">
            {t("optionalHint")}
          </span>
        ) : null}
        <button
          ref={submitRef}
          type="submit"
          autoFocus
          disabled={pending}
          className={buttonClasses("primary", "ml-auto min-w-32")}
        >
          {pending ? (
            <span className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : mode === "collect" ? (
            <BookmarkPlusIcon className="size-4" />
          ) : (
            <span aria-hidden="true">+</span>
          )}
          {t(`submit.${mode}`)}
        </button>
      </div>
    </form>
  );
}

function QuickLogDone({
  done,
  username,
  pending,
  onAnother,
  onClose,
  onUndo,
}: {
  done: Extract<View, { kind: "done" }>;
  username: string;
  pending: boolean;
  onAnother: () => void;
  onClose: () => void;
  onUndo: () => void;
}) {
  const t = useTranslations("QuickLog");
  const already = done.collection?.alreadyOwned ?? false;
  const title =
    done.mode === "collect"
      ? t(already ? "doneTitle.collectAlready" : "doneTitle.collect")
      : done.mode === "both"
        ? t(already ? "doneTitle.bothAlready" : "doneTitle.both")
        : t("doneTitle.log");
  // Nothing to undo when the only change asked for was already there.
  const canUndo = Boolean(done.logId) || (done.collection !== null && !already);

  return (
    <div className="flex flex-col items-center gap-4 px-6 py-8 text-center" role="status">
      <span className="grid size-12 place-items-center rounded-full bg-accent/15 text-accent">
        {done.mode === "collect" && !already ? (
          <BookmarkPlusIcon className="quicklog-pop size-6" />
        ) : (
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
        )}
      </span>
      <div className="flex flex-col gap-1">
        <p className="text-h3 font-semibold">{title}</p>
        <p className="text-sm text-fg-muted">
          {done.fragrance.brand_name} · {done.fragrance.name}
        </p>
        {already && done.mode === "both" ? (
          <p className="mt-1 text-xs text-fg-faint">{t("alreadyNote")}</p>
        ) : null}
        {done.reviewSkipped ? (
          <p className="mt-1 text-xs text-fg-faint">{t("reviewSkipped")}</p>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          autoFocus
          onClick={onAnother}
          className={buttonClasses("primary", undefined, "sm")}
        >
          {t("another")}
        </button>
        {done.collection ? (
          <Link
            href={`/${username}/collection`}
            onClick={onClose}
            className={buttonClasses("secondary", undefined, "sm")}
          >
            {t("viewCollection")}
          </Link>
        ) : null}
        <Link
          href={`/fragrances/${done.fragrance.slug}`}
          onClick={onClose}
          className={buttonClasses("secondary", undefined, "sm")}
        >
          {t("viewFragrance")}
        </Link>
        {canUndo ? (
          <button
            type="button"
            onClick={onUndo}
            disabled={pending}
            className="link-underline px-2 text-xs text-fg-muted"
          >
            {t("undo")}
          </button>
        ) : null}
      </div>
    </div>
  );
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M5 12.5l4.5 4.5L19 7.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function BookmarkPlusIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M7 3.75h10a1.25 1.25 0 0 1 1.25 1.25v15.25L12 16.5l-6.25 3.75V5A1.25 1.25 0 0 1 7 3.75Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M12 7.5v5M9.5 10h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
