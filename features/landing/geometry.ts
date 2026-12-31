import { inOut, move, MOVES, type Target } from "./timeline";

/** A box on screen, in CSS pixels, or as fractions of a picture. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const mix = (a: Rect, b: Rect, t: number): Rect => ({ h: lerp(a.h, b.h, t), w: lerp(a.w, b.w, t), x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });

export const centre = (r: Rect) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

/** The two building pictures, and where the three rooms sit in each, as fractions of the picture. */
export const ART = {
  dark: {
    base: 0.935,
    height: 0.72,
    middle: 0.4975,
    rooms: [
      { h: 0.092, w: 0.098, x: 0.298, y: 0.7 },
      { h: 0.104, w: 0.0785, x: 0.3665, y: 0.597 },
      { h: 0.1136, w: 0.1022, x: 0.3703, y: 0.4865 },
    ],
    src: "/landing/08-building-night.jpg",
    width: 0.555,
  },
  light: {
    base: 0.88,
    height: 0.52,
    middle: 0.5,
    rooms: [
      { h: 0.07, w: 0.062, x: 0.348, y: 0.716 },
      { h: 0.088, w: 0.058, x: 0.405, y: 0.63 },
      { h: 0.08, w: 0.062, x: 0.405, y: 0.548 },
    ],
    src: "/landing/08-building-light.jpg",
    width: 0.4,
  },
} as const;
export type Art = (typeof ART)[keyof typeof ART];

export const RATIO = 2576 / 1449;
const PHONE = 768;
/** The closest the camera gets: past this the picture turns soft before the window covers it. */
const CLOSEST = 2.8;
/** How far out it pulls between two rooms. */
const CLIMB = 1.4;

export interface Stage {
  vw: number;
  vh: number;
  phone: boolean;
  /** Where the app window comes to rest. */
  app: Rect;
}

export function stageFor(vw: number, vh: number): Stage {
  const phone = vw < PHONE;
  const w = phone ? vw - 24 : Math.min(1152, vw - 64);
  const h = phone ? Math.min(600, vh - 188) : Math.min(680, vh - 196);
  return { app: { h, w, x: (vw - w) / 2, y: vh - h - (phone ? 16 : 28) }, phone, vh, vw };
}

/** The picture's box at rest: the building stands under the headline, on the bottom edge. */
export function picture({ vw, vh, phone }: Stage, art: Art): Rect {
  const tall = (vh * (phone ? 0.42 : 0.52)) / art.height;
  const w = Math.min(tall * RATIO, (vw * (phone ? 1.05 : 0.8)) / art.width);
  const h = w / RATIO;
  return { h, w, x: vw / 2 - art.middle * w, y: vh * 0.985 - art.base * h };
}

/** A camera position: a point of the picture, where it sits on screen, and how close. */
function pose(stage: Stage, art: Art, target: Target) {
  const box = picture(stage, art);
  if (target === "building") {
    const point = { x: art.middle * box.w, y: (art.base - art.height / 2) * box.h };
    return { point, scale: 1, screen: { x: box.x + point.x, y: box.y + point.y } };
  }
  const room = art.rooms[target];
  return {
    point: centre({ h: room.h * box.h, w: room.w * box.w, x: room.x * box.w, y: room.y * box.h }),
    scale: Math.min(CLOSEST, (stage.app.w * (stage.phone ? 0.7 : 0.42)) / (room.w * box.w)),
    screen: centre(stage.app),
  };
}

/** How the camera holds the picture at `u`, and where that puts each room. */
export function shot(stage: Stage, art: Art, u: number): { scale: number; x: number; y: number; rooms: Rect[] } {
  const { index, t } = move(u);
  const { from, to } = MOVES[index]!;
  const a = pose(stage, art, from);
  const b = pose(stage, art, to);
  const e = inOut(t);
  let scale = lerp(a.scale, b.scale, e);
  // Between two rooms the camera backs off while it climbs.
  if (from !== "building" && to !== "building") scale -= (scale - CLIMB) * Math.sin(Math.PI * e);
  const x = lerp(a.screen.x, b.screen.x, e) - lerp(a.point.x, b.point.x, e) * scale;
  const y = lerp(a.screen.y, b.screen.y, e) - lerp(a.point.y, b.point.y, e) * scale;
  const box = picture(stage, art);
  const rooms = art.rooms.map((r) => ({ h: r.h * box.h * scale, w: r.w * box.w * scale, x: x + r.x * box.w * scale, y: y + r.y * box.h * scale }));
  return { rooms, scale, x, y };
}

/** A fraction of a full-bleed 16:9 picture or clip, in screen pixels. */
export function cover({ vw, vh }: Stage, part: Rect): Rect {
  const w = Math.max(vw, vh * RATIO);
  const h = w / RATIO;
  return { h: part.h * h, w: part.w * w, x: (vw - w) / 2 + part.x * w, y: (vh - h) / 2 + part.y * h };
}
