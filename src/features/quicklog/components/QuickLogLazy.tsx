"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";

import { openQuickLog } from "../open";

/**
 * The Quick Log dialog is only for signed-in members and stays closed until
 * asked for, so its code is loaded after the page instead of with it. The
 * "L" shortcut is listened for here, from the start: a press made before the
 * dialog's code arrives is remembered and opens it as soon as it is ready.
 */
const QuickLogDialog = dynamic(() => import("./QuickLog").then((m) => m.QuickLogDialog), {
  ssr: false,
});

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

export function QuickLogLazy({ username }: { username: string }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        event.key.toLowerCase() !== "l" ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.repeat ||
        isTyping(event.target) ||
        document.querySelector("dialog[open]")
      )
        return;
      event.preventDefault();
      openQuickLog();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return <QuickLogDialog username={username} />;
}
