"use client";

import { useEffect } from "react";

import { refreshViewer } from "@/features/viewer/ViewerProvider";

import { markNotificationsSeen } from "../actions";
import { SEEN_COOKIE } from "../constants";
import { decodeCookie } from "../count";

const YEAR_SECONDS = 60 * 60 * 24 * 365;

const readSeenCookie = () =>
  document.cookie
    .split("; ")
    .find((c) => c.startsWith(`${SEEN_COOKIE}=`))
    ?.slice(SEEN_COOKIE.length + 1);

/**
 * Marks the notifications on screen as seen once the page has been shown.
 *
 * The cookie only holds a timestamp, so it is written here in the browser:
 * no server request, and the page is not re-rendered, so the "New" markers
 * stay for this visit and are gone on the next one. The header badge counts
 * again straight away (now zero).
 */
export function MarkSeen({ latest }: { latest: string }) {
  useEffect(() => {
    const parsed = Date.parse(latest);
    if (Number.isNaN(parsed)) return;
    // Database times have microseconds and the cookie keeps milliseconds: round
    // up so the newest notification itself no longer counts. Never in the future.
    const time = Math.min(Math.floor(parsed) + 1, Date.now());
    const value = new Date(time).toISOString();
    const current = Date.parse(decodeCookie(readSeenCookie() ?? ""));
    if (!Number.isNaN(current) && current >= time) return refreshViewer();
    const secure = location.protocol === "https:" ? "; secure" : "";
    document.cookie = `${SEEN_COOKIE}=${value}; path=/; max-age=${YEAR_SECONDS}; samesite=lax${secure}`;
    if (readSeenCookie() === value) return refreshViewer();
    // An older, server-only (httpOnly) cookie cannot be replaced from here:
    // let the server rewrite it once in the readable form.
    void markNotificationsSeen(latest).then(refreshViewer);
  }, [latest]);
  return null;
}
