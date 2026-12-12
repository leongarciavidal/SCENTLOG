/** Plain values shared by client and server (no zod: safe for the browser bundle). */

export const DIARY_STATUSES = ["owned", "tested", "wishlist", "finished"] as const;
export type DiaryStatus = (typeof DIARY_STATUSES)[number];
/**
 * Statuses offered in the interface. "tested" and "finished" stay in the
 * database (a review of a fragrance you don't own still needs a diary entry,
 * stored as "tested") but are not shown or selectable.
 */
export const VISIBLE_STATUSES = ["owned", "wishlist"] as const;
export type VisibleStatus = (typeof VISIBLE_STATUSES)[number];
export const isVisibleStatus = (status: string): status is VisibleStatus =>
  (VISIBLE_STATUSES as readonly string[]).includes(status);
