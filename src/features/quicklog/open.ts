/** Window event that opens the Quick Log dialog from any trigger. */
export const QUICKLOG_EVENT = "scentlog:quicklog";

export function openQuickLog() {
  window.dispatchEvent(new Event(QUICKLOG_EVENT));
}
