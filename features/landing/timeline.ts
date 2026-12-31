/*
 * One continuous shot, driven by scroll. Time is measured in screens
 * scrolled: the camera dives into a lit window, the window opens into the
 * app, the camera pulls out, climbs and dives again. It never cuts.
 */

/** Length of the shot, in screens of scroll. */
export const END = 6.5;

const clamp = (n: number) => Math.min(1, Math.max(0, n));
/** How far `u` is through a to b, from 0 to 1. */
export const span = (u: number, a: number, b: number) => clamp((u - a) / (b - a));
export const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const glide = (u: number, a: number, b: number) => inOut(span(u, a, b));

/** The whole building, or one of its three rooms: reception, meeting room, back office. */
export type Target = "building" | 0 | 1 | 2;

/** The camera's moves. Each is also the stretch of scroll that plays one fly-through clip. */
export const MOVES: readonly { at: readonly [number, number]; from: Target; to: Target }[] = [
  { at: [0.1, 1.2], from: "building", to: 0 },
  { at: [1.9, 2.75], from: 0, to: 1 },
  { at: [3.6, 4.45], from: 1, to: 2 },
  { at: [5.35, 6.2], from: 2, to: "building" },
];

/** Which move the camera is in, or last finished, and how far through it is. */
export function move(u: number) {
  let index = 0;
  while (index < MOVES.length - 1 && u >= MOVES[index + 1]!.at[0]) index++;
  const { at } = MOVES[index]!;
  return { index, t: span(u, at[0], at[1]) };
}

/** When each moment's window opens, and when it shuts again. */
const WINDOWS = [
  { close: [1.75, 2.25], open: [0.65, 1.35] },
  { close: [3.45, 3.95], open: [2.45, 3.05] },
  { close: [5.15, 5.65], open: [4.15, 4.75] },
] as const;

/** 0 while the window is a room of the building, 1 when it is the app. */
export const portal = (u: number) => Math.max(...WINDOWS.map(({ open, close }) => glide(u, open[0], open[1]) * (1 - glide(u, close[0], close[1]))));

/** Which of the three moments the window holds. It changes only while the window is shut. */
export const moment = (u: number) => (u < 2.35 ? 0 : u < 4.05 ? 1 : 2);

/** The violet light's two journeys: booking to deal, deal to invoice. */
export const FLIGHTS = [
  [2.05, 2.65],
  [3.75, 4.35],
] as const;

/** How lit each room is: the first as the camera nears, the others as the light arrives. */
export const lit = (u: number, room: 0 | 1 | 2) => [span(u, 0.2, 0.7), span(u, 2.55, 2.75), span(u, 4.25, 4.45)][room]!;

/** The last view: the camera is out and the building stays lit. */
export const finale = (u: number) => span(u, 5.95, 6.35);
