/**
 * Notices when a server action has finished in this tab.
 *
 * Pages are cached and the visitor's own data (their rating, review, lists,
 * notification badge…) is read in the browser, so after any action — saving a
 * review, logging a wear, following someone — that data has to be read again.
 * Next.js sends every server action as a POST with a `next-action` header, so
 * watching `fetch` for those covers all forms and buttons at once, without
 * each component having to remember to ask.
 */
const ACTION_HEADER = "next-action";

let installed = false;

function isServerAction(init?: RequestInit): boolean {
  const headers = init?.headers;
  if (!headers) return false;
  if (headers instanceof Headers) return headers.has(ACTION_HEADER);
  if (Array.isArray(headers)) return headers.some(([name]) => name.toLowerCase() === ACTION_HEADER);
  return Object.keys(headers).some((name) => name.toLowerCase() === ACTION_HEADER);
}

/** Calls `onDone` after every server action response; installs once per tab. */
export function observeServerActions(onDone: () => void) {
  if (installed || typeof window === "undefined") return;
  installed = true;
  const original = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const response = await original(input, init);
    if (isServerAction(init)) {
      // After the action's own response has been handled by the router.
      setTimeout(onDone, 0);
    }
    return response;
  };
}
