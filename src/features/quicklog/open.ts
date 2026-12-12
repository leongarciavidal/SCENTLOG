/** Window event that opens the Quick Log dialog from any trigger. */
export const QUICKLOG_EVENT = "scentlog:quicklog";

// The dialog's code loads lazily after the page; a request made before it is
// ready is remembered here and honoured as soon as the dialog mounts.
let pending = false;

export function openQuickLog() {
  pending = true;
  window.dispatchEvent(new Event(QUICKLOG_EVENT));
}

/** Whether an open was requested and not handled yet (clears the request). */
export function takeQuickLogRequest() {
  const requested = pending;
  pending = false;
  return requested;
}
