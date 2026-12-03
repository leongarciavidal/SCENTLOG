"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";

import { Button } from "@/components/ui/Button";

import {
  addToList,
  removeFromList,
  reorderList,
  searchFragrancesForList,
  setListItemNote,
} from "../actions";

type Item = { id: string; name: string; brand: string; concentration: string; note: string | null };
type Result = Awaited<ReturnType<typeof searchFragrancesForList>>[number];

/** Search-and-add box plus the ordered list of items with move/remove controls. */
export function ListItemsEditor({ listId, items }: { listId: string; items: Item[] }) {
  const t = useTranslations("Lists");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [searched, setSearched] = useState(false);
  const [pending, startTransition] = useTransition();
  const inList = new Set(items.map((i) => i.id));

  // Debounced search: waits 250 ms after the last keystroke.
  useEffect(() => {
    if (query.trim().length < 2) return;
    const timer = setTimeout(async () => {
      setResults(await searchFragrancesForList(query));
      setSearched(true);
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const move = (index: number, delta: number) => {
    const order = items.map((i) => i.id);
    const [moved] = order.splice(index, 1);
    order.splice(index + delta, 0, moved);
    startTransition(async () => void (await reorderList(listId, order)));
  };

  return (
    <div className="flex flex-col gap-12">
      <section className="flex flex-col gap-4" aria-labelledby="add-title">
        <h2 id="add-title" className="section-title">
          {t("addTitle")}
        </h2>
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (e.target.value.trim().length < 2) {
              setResults([]);
              setSearched(false);
            }
          }}
          placeholder={t("searchPlaceholder")}
          aria-label={t("searchPlaceholder")}
          className="h-12 rounded-sm border border-line-strong bg-elevated px-4 text-fg placeholder:text-fg-faint focus:border-fg focus:outline-none"
        />
        {results.length > 0 ? (
          <ul
            className="flex flex-col divide-y divide-line border border-line"
            aria-label={t("addTitle")}
          >
            {results.map((result) => (
              <li key={result.id} className="flex items-center justify-between gap-4 px-4 py-3">
                <span className="min-w-0">
                  <span className="eyebrow mr-2">{result.brand.name}</span>
                  <span className="font-serif text-lg">{result.name}</span>
                  <span className="ml-2 text-xs text-fg-faint">
                    {result.concentration.toUpperCase()}
                    {result.release_year ? ` · ${result.release_year}` : ""}
                  </span>
                </span>
                {inList.has(result.id) ? (
                  <span className="text-xs text-accent">{t("added")}</span>
                ) : (
                  <Button
                    variant="secondary"
                    className="h-9 px-4 text-xs"
                    disabled={pending}
                    aria-label={`${t("add")}: ${result.brand.name} ${result.name}`}
                    onClick={() =>
                      startTransition(async () => void (await addToList(listId, result.id)))
                    }
                  >
                    {t("add")}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        ) : searched ? (
          <p className="text-sm text-fg-faint">{t("noResults")}</p>
        ) : null}
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="items-title">
        <h2 id="items-title" className="section-title">
          {t("items")} · {t("count", { count: items.length })}
        </h2>
        {items.length === 0 ? (
          <p className="text-sm text-fg-faint">{t("emptyListOwn")}</p>
        ) : (
          <ol className="flex flex-col divide-y divide-line border-y border-line">
            {items.map((item, index) => (
              <li key={item.id} className="flex flex-col gap-2 py-3">
                <div className="flex items-center gap-3 sm:gap-4">
                  <span className="w-6 shrink-0 text-sm font-semibold text-fg-faint tabular-nums">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="eyebrow mr-2 block sm:inline">{item.brand}</span>
                    <span className="font-serif text-lg">{item.name}</span>
                    <span className="ml-2 text-xs text-fg-faint">
                      {item.concentration.toUpperCase()}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    <IconButton
                      label={`${t("moveUp")}: ${item.name}`}
                      disabled={pending || index === 0}
                      onClick={() => move(index, -1)}
                    >
                      ↑
                    </IconButton>
                    <IconButton
                      label={`${t("moveDown")}: ${item.name}`}
                      disabled={pending || index === items.length - 1}
                      onClick={() => move(index, 1)}
                    >
                      ↓
                    </IconButton>
                    <IconButton
                      label={`${t("remove")}: ${item.name}`}
                      disabled={pending}
                      onClick={() =>
                        startTransition(async () => void (await removeFromList(listId, item.id)))
                      }
                    >
                      ×
                    </IconButton>
                  </span>
                </div>
                <ItemNote listId={listId} item={item} />
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

/** The creator's note on one item: shown as text, edited in place. */
function ItemNote({ listId, item }: { listId: string; item: Item }) {
  const t = useTranslations("Lists");
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(item.note ?? "");
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const id = `note-${item.id}`;

  if (!editing) {
    return (
      <div className="flex flex-col gap-1 pl-9 sm:pl-10">
        {item.note ? (
          <p className="border-l border-accent pl-3 text-sm whitespace-pre-line text-fg-muted">
            {item.note}
          </p>
        ) : null}
        <button
          type="button"
          onClick={() => {
            setValue(item.note ?? "");
            setEditing(true);
          }}
          className="self-start text-xs text-fg-faint underline-offset-4 hover:text-accent hover:underline"
          aria-label={`${item.note ? t("noteEdit") : t("noteAdd")}: ${item.name}`}
        >
          {item.note ? t("noteEdit") : `+ ${t("noteAdd")}`}
        </button>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-2 pl-9 sm:pl-10"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const { ok } = await setListItemNote(listId, item.id, value);
          setFailed(!ok);
          if (ok) setEditing(false);
        });
      }}
    >
      <label htmlFor={id} className="sr-only">
        {t("noteLabel", { name: item.name })}
      </label>
      <textarea
        id={id}
        value={value}
        maxLength={500}
        rows={2}
        autoFocus
        onChange={(e) => setValue(e.target.value)}
        aria-describedby={`${id}-hint`}
        className="min-h-16 w-full resize-y rounded-sm border border-line-strong bg-elevated px-3 py-2 text-sm leading-relaxed text-fg focus:border-accent focus:outline-none"
      />
      <p id={`${id}-hint`} className="text-xs text-fg-faint">
        {failed ? <span className="text-danger">{t("noteError")} </span> : null}
        {t("noteHint")} <span className="tabular-nums">{value.length}/500</span>
      </p>
      <div className="flex items-center gap-3">
        <Button type="submit" variant="secondary" className="h-9 px-4 text-xs" disabled={pending}>
          {t("noteSave")}
        </Button>
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="text-xs text-fg-faint hover:text-fg"
        >
          {t("noteCancel")}
        </button>
      </div>
    </form>
  );
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex size-9 items-center justify-center border border-line-strong text-fg-muted transition-colors hover:border-fg hover:text-fg disabled:opacity-30"
    >
      {children}
    </button>
  );
}
