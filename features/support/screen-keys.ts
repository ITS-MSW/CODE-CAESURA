/**
 * The library's support screens answer their own keys (J, K, C…) while
 * focus is inside them. These let the module's keys reach them from
 * anywhere on the page.
 */

/** Puts focus inside the screen drawn in `box`, unless the page already has it somewhere. */
export function focusIn(box: HTMLElement | null) {
  if (!box || (document.activeElement && document.activeElement !== document.body)) return;
  const target = box.querySelector<HTMLElement>(":scope > [tabindex='-1']") ?? box.querySelector<HTMLElement>("[role='option'][tabindex='0'], [role='row'][tabindex='0'], [role='listbox']");
  target?.focus({ preventScroll: true });
}

/** Presses one of the screen's own keys, as C for its new issue. */
export function pressIn(box: HTMLElement | null, key: string) {
  const root = box?.firstElementChild;
  root?.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key }));
}
