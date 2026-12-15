import { createElement, type ComponentProps } from "react";
import { createNavigation } from "next-intl/navigation";

import { routing } from "./routing";

// Locale-aware versions of Next.js navigation helpers.
// Always import Link / redirect / useRouter from here, not from "next/link".
const navigation = createNavigation(routing);
export const { redirect, usePathname, useRouter, getPathname } = navigation;

/**
 * Locale-aware <Link> that does NOT prefetch by default.
 *
 * Every page is rendered on demand, so Next.js's default prefetch turned each
 * link that scrolled into view into a server render: one visit cost 25–110
 * function invocations (measured on a production build). Navigation still
 * works the same; it just renders on click. Pass `prefetch` explicitly where a
 * route is worth warming up.
 */
export function Link({ prefetch = false, ...props }: ComponentProps<typeof navigation.Link>) {
  return createElement(navigation.Link, { prefetch, ...props });
}
