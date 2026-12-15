/**
 * Translation namespaces used by Client Components ("use client"). Only these
 * are sent to the browser; Server Components read every namespace on the
 * server. When a client component starts using a new namespace, add it here
 * (or to ADMIN_NAMESPACES when it is only used under /admin).
 */
export const CLIENT_NAMESPACES = [
  "Account",
  "Admin",
  "Auth",
  "Banner",
  "Catalogue",
  "Common",
  "Compare",
  "Diary",
  "DiscoverSearch",
  "Errors",
  "Favorites",
  "Forms",
  "Fragrance",
  "Journal",
  "Languages",
  "Lists",
  "Layering",
  "Logs",
  "Nav",
  "Notifications",
  "Profile",
  "QuickLog",
  "ReviewPhotos",
  "ProfileNav",
  "Ratings",
  "ReviewTranslation",
  "Reviews",
  "Settings",
  "Social",
  "Theme",
  "Wishlist",
] as const;

/** Only needed by the admin pages: sent by the admin layout, not to every visitor. */
export const ADMIN_NAMESPACES = [
  "SourcesAdmin",
  "BrandsAdmin",
  "DemoAdmin",
  "JournalAdmin",
] as const;

/** Keeps only the given translation namespaces (the ones sent to the browser). */
export function pickMessages(messages: Record<string, unknown>, keys: readonly string[]) {
  return Object.fromEntries(keys.filter((k) => k in messages).map((k) => [k, messages[k]]));
}
