/*
 * The page is one shot, driven by scroll. Time is measured in screens
 * scrolled: the camera flies into the lit window, the window opens into the
 * app, three moments play inside it, then the camera pulls back out.
 */

/** Length of the shot, in screens of scroll. */
export const END = 7;

const clamp = (n: number) => Math.min(1, Math.max(0, n));
/** How far `u` is through a to b, from 0 to 1. */
export const span = (u: number, a: number, b: number) => clamp((u - a) / (b - a));
const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const glide = (u: number, a: number, b: number) => inOut(span(u, a, b));

/** Where the pull back starts. */
const BACK = 5.6;

/** 0 on the whole building, 1 flown up to the lit window. */
export const camera = (u: number) => (u < BACK ? glide(u, 0.1, 1.15) : 1 - glide(u, 5.85, 6.7));

/** 0 while the window is a room of the building, 1 when it is the app. */
export const portal = (u: number) => (u < BACK ? glide(u, 0.55, 1.55) : 1 - glide(u, BACK, 6.4));

/** How lit the window is: violet before it opens, gone once the camera is out. */
export const glow = (u: number) => (u < BACK ? span(u, 0.25, 0.55) : 1 - span(u, 6.4, 6.7));

/** The changes of scene inside the window: booking, deal, invoice. */
export const CUTS = [
  [2, 2.75],
  [3.2, 3.95],
  [4.4, 5.15],
] as const;

/** Which screen the window shows: 0 to 3, fractional while one gives way to the next. */
export const scene = (u: number) => CUTS.reduce((sum, [a, b]) => sum + glide(u, a, b), 0);

/** The scroll time at which each screen is at rest. */
export const STOPS = [1.75, 2.95, 4.15, 5.35] as const;
