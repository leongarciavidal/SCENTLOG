"use server";

import { cookies } from "next/headers";
import { z } from "zod";

import { SEEN_COOKIE } from "./constants";

/**
 * Remembers that notifications up to `latest` have been seen. Setting the
 * cookie in a Server Action re-renders the layout, so the header badge clears.
 */
export async function markNotificationsSeen(latest: string) {
  const parsed = z.iso.datetime({ offset: true }).safeParse(latest);
  if (!parsed.success) return;
  // Database times have microseconds and the cookie keeps milliseconds: round
  // up so the newest notification itself no longer counts. Never in the future.
  const time = Math.min(Math.floor(Date.parse(parsed.data)) + 1, Date.now());
  const jar = await cookies();
  const current = Date.parse(jar.get(SEEN_COOKIE)?.value ?? "");
  if (!Number.isNaN(current) && current >= time) return;
  jar.set(SEEN_COOKIE, new Date(time).toISOString(), {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
  });
}
