/**
 * The library's Task Board and Notes Hub answer their own keys (J, K, X…)
 * while focus is inside them. This puts focus there when a view opens, so
 * those keys work without a click first.
 */

/** Focuses the library screen drawn directly inside `box`, unless focus is already in it. */
export function focusScreen(box: HTMLElement | null) {
  const root = box?.querySelector<HTMLElement>(":scope > [tabindex='-1']") ?? null;
  if (root && !root.contains(document.activeElement)) root.focus({ preventScroll: true });
}
