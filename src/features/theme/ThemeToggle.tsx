"use client";

import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";

import { cn } from "@/lib/utils";

import { THEME_STORAGE_KEY, type Theme } from "./theme";

function readTheme(): Theme {
  return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
}

/** Re-render when the theme changes here or in another tab. */
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  const onStorage = (event: StorageEvent) => {
    if (event.key !== THEME_STORAGE_KEY) return;
    applyTheme(event.newValue === "light" ? "light" : "dark", false);
  };
  window.addEventListener("storage", onStorage);
  return () => {
    observer.disconnect();
    window.removeEventListener("storage", onStorage);
  };
}

function applyTheme(theme: Theme, persist = true) {
  const root = document.documentElement;
  if (theme === "light") root.setAttribute("data-theme", "light");
  else root.removeAttribute("data-theme");
  if (!persist) return;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Private mode or storage disabled: the change still applies to this page.
  }
}

/**
 * Switch theme with a circular reveal from the control that was clicked
 * (View Transitions API). Falls back to an instant switch where the API is
 * missing or with prefers-reduced-motion.
 */
function switchTheme(theme: Theme, from?: HTMLElement | null) {
  const root = document.documentElement;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!document.startViewTransition || reduced || !from) {
    applyTheme(theme);
    return;
  }
  const box = from.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  root.setAttribute("data-theme-switching", "");
  const transition = document.startViewTransition(() => applyTheme(theme));
  transition.ready
    .then(() =>
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        {
          duration: 560,
          easing: "cubic-bezier(0.16, 1, 0.3, 1)",
          pseudoElement: "::view-transition-new(root)",
        },
      ),
    )
    .catch(() => {});
  transition.finished.finally(() => root.removeAttribute("data-theme-switching"));
}

/** The current theme. During hydration it reports the server default (dark). */
function useTheme(): Theme {
  return useSyncExternalStore(subscribe, readTheme, () => "dark");
}

function SunIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
    </svg>
  );
}

function MoonIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    >
      <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
    </svg>
  );
}

/** Header button: one click switches theme. The icon shows the mode it switches to. */
export function ThemeToggleButton({ className }: { className?: string }) {
  const t = useTranslations("Theme");
  const theme = useTheme();
  const next: Theme = theme === "dark" ? "light" : "dark";
  const label = next === "light" ? t("switchToLight") : t("switchToDark");

  return (
    <button
      type="button"
      onClick={(event) => switchTheme(next, event.currentTarget)}
      aria-label={label}
      title={label}
      className={cn(
        "press flex size-9 items-center justify-center rounded-full text-fg-muted hover:bg-elevated hover:text-fg",
        className,
      )}
    >
      {next === "light" ? (
        <SunIcon key="sun" className="spin-in size-[1.125rem]" />
      ) : (
        <MoonIcon key="moon" className="spin-in size-[1.125rem]" />
      )}
    </button>
  );
}

/** Two-option control (settings, account menu): Dark · Light. */
export function ThemeSwitch({ className }: { className?: string }) {
  const t = useTranslations("Theme");
  const theme = useTheme();
  const options: { value: Theme; label: string; Icon: typeof SunIcon }[] = [
    { value: "dark", label: t("dark"), Icon: MoonIcon },
    { value: "light", label: t("light"), Icon: SunIcon },
  ];

  return (
    <div
      role="radiogroup"
      aria-label={t("label")}
      className={cn("inline-flex rounded-md border border-line p-0.5", className)}
    >
      {options.map(({ value, label, Icon }) => {
        const active = theme === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={(event) => switchTheme(value, event.currentTarget)}
            className={cn(
              "press inline-flex h-8 items-center gap-2 rounded-sm px-3 text-secondary font-medium",
              active ? "bg-elevated text-fg" : "text-fg-muted hover:text-fg",
            )}
          >
            <Icon className="size-4" />
            {label}
          </button>
        );
      })}
    </div>
  );
}
