"use client";

import { useEffect } from "react";

import { markNotificationsSeen } from "../actions";

/** Marks the notifications on screen as seen once the page has been shown. */
export function MarkSeen({ latest }: { latest: string }) {
  useEffect(() => {
    void markNotificationsSeen(latest);
  }, [latest]);
  return null;
}
