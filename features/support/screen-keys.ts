/**
 * The library's support screens answer their own keys (J, K, C…) while
 * focus is inside them. This lets the module put focus there, so
 * they answer from the start.
 */

/** Puts focus inside the screen drawn in `box`, unless the page already has it somewhere. */
export function focusIn(box: HTMLElement | null) {
  if (!box || (document.activeElement && document.activeElement !== document.body)) return;
  const target = box.querySelector<HTMLElement>(":scope > [tabindex='-1']") ?? box.querySelector<HTMLElement>("[role='option'][tabindex='0'], [role='row'][tabindex='0'], [role='listbox']");
  target?.focus({ preventScroll: true });
}
