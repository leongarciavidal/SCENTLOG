"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { SEEN_COOKIE } from "@/features/notifications/constants";
import { countNew, seenSince } from "@/features/notifications/count";
import { createClient } from "@/lib/supabase/client";

import { observeServerActions } from "./action-observer";

/**
 * Who is looking at the page, worked out in the browser.
 *
 * Pages are the same for everyone (so they can be cached and served without
 * running a server function); the parts that depend on the visitor — the
 * account menu, the notifications badge, "your rating"… — read this context.
 * The session comes from the auth cookies and the profile straight from
 * Supabase (Row Level Security applies), so none of it costs a server render.
 */
export type Viewer = {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  is_admin: boolean;
};

type ViewerState = {
  /** "unknown" until the browser has checked the session. */
  status: "unknown" | "anonymous" | "signed-in";
  viewer: Viewer | null;
  unread: number;
  /** Checks the session and the notifications again. */
  refresh: () => void;
};

const ViewerContext = createContext<ViewerState>({
  status: "unknown",
  viewer: null,
  unread: 0,
  refresh: () => {},
});

export const useViewer = () => useContext(ViewerContext);

/** Fired after server actions and by pages that change what the header shows. */
export const VIEWER_REFRESH_EVENT = "scentlog:viewer-refresh";

export function refreshViewer() {
  window.dispatchEvent(new Event(VIEWER_REFRESH_EVENT));
}

const noSubscription = () => () => {};
const readCookie = (name: string) =>
  document.cookie
    .split("; ")
    .find((c) => c.startsWith(`${name}=`))
    ?.slice(name.length + 1);
/** Supabase keeps the session in cookies named sb-<project>-auth-token(.n). */
const hasAuthCookie = () => /(?:^|; )sb-[^=]*-auth-token/.test(document.cookie);

export function ViewerProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // Known synchronously after hydration: without an auth cookie the visitor
  // is anonymous, so signed-out visitors never see a placeholder.
  const cookie = useSyncExternalStore(noSubscription, hasAuthCookie, () => null);
  const [state, setState] = useState<Omit<ViewerState, "refresh">>({
    status: "unknown",
    viewer: null,
    unread: 0,
  });
  const supabaseRef = useRef<ReturnType<typeof createClient> | null>(null);
  const run = useRef(0);

  const check = useCallback(async () => {
    const id = ++run.current;
    supabaseRef.current ??= createClient();
    const supabase = supabaseRef.current;
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const uid = session?.user.id;
    if (!uid) {
      if (id === run.current) setState({ status: "anonymous", viewer: null, unread: 0 });
      return;
    }
    const [{ data: profile }, unread] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, username, display_name, avatar_url, is_admin")
        .eq("id", uid)
        .maybeSingle(),
      countNew(supabase, uid, seenSince(readCookie(SEEN_COOKIE))).catch(() => 0),
    ]);
    if (id !== run.current) return;
    setState(
      profile
        ? { status: "signed-in", viewer: profile, unread }
        : { status: "anonymous", viewer: null, unread: 0 },
    );
  }, []);

  // Again on every navigation: signing in, out or marking notifications as
  // seen all end on another page or a server action that changes cookies.
  useEffect(() => {
    if (cookie === null) return;
    void check();
  }, [cookie, pathname, check]);

  // Any server action may change what is shown for the visitor.
  useEffect(() => observeServerActions(refreshViewer), []);

  useEffect(() => {
    const onRefresh = () => void check();
    window.addEventListener(VIEWER_REFRESH_EVENT, onRefresh);
    return () => window.removeEventListener(VIEWER_REFRESH_EVENT, onRefresh);
  }, [check]);

  const value = useMemo<ViewerState>(() => {
    // Before the first check finishes, no auth cookie already means anonymous.
    const base =
      state.status === "unknown" && cookie === false
        ? { status: "anonymous" as const, viewer: null, unread: 0 }
        : state;
    return { ...base, refresh: () => void check() };
  }, [state, cookie, check]);

  return <ViewerContext.Provider value={value}>{children}</ViewerContext.Provider>;
}
