/**
 * The library's Task Board and Notes Hub answer their keys (N, J, K…)
 * while focus is inside them. These put focus there, so the module's
 * own shortcuts reach them from anywhere on the page.
 */

/** Focuses the library screen drawn directly inside `box`, unless focus is already in it. */
export function focusScreen(box: HTMLElement | null) {
  const root = box?.querySelector<HTMLElement>(":scope > [tabindex='-1']") ?? null;
  if (root && !root.contains(document.activeElement)) root.focus({ preventScroll: true });
  return root;
}

/** Presses one of the screen's own keys, as N for its quick add. */
export function pressIn(box: HTMLElement | null, key: string) {
  focusScreen(box)?.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key }));
}
