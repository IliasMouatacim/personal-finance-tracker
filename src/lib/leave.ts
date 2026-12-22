/**
 * Navigates with a full page load, on purpose: it drops every cached query, so
 * nothing from one session is left in memory for the next.
 */
export function leaveTo(path: string): void {
  window.location.assign(path);
}
