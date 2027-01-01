/*
 * The windows are live screens with lists of their own. Under a finger those
 * lists would take the swipe and the page would seem stuck, so on a touch
 * screen they hold still: a tap still works, sideways scrolling too, and a
 * swipe up or down moves the page.
 */
export const SWIPE_THROUGH = "pointer-coarse:[&_.overflow-y-auto]:overflow-y-hidden pointer-coarse:[&_.overflow-auto]:overflow-y-hidden";
