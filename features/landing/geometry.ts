/** A box on screen, in CSS pixels. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const mix = (a: Rect, b: Rect, t: number): Rect => ({ h: lerp(a.h, b.h, t), w: lerp(a.w, b.w, t), x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });

/** The two buildings, and where each one's violet room sits, as fractions of the picture. */
export const ART = {
  dark: { base: 0.935, height: 0.72, lit: { h: 0.1136, w: 0.1022, x: 0.3703, y: 0.4865 }, middle: 0.4975, src: "/landing/08-building-night.jpg", width: 0.555 },
  light: { base: 0.88, height: 0.52, lit: { h: 0.072, w: 0.062, x: 0.408, y: 0.47 }, middle: 0.5, src: "/landing/08-building-light.jpg", width: 0.4 },
} as const;
export type Art = (typeof ART)[keyof typeof ART];

const RATIO = 2576 / 1449;
export const PHONE = 768;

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

/** How the camera moves the picture at `z`, and where that puts the violet room. */
export function shot(stage: Stage, art: Art, z: number): { scale: number; x: number; y: number; room: Rect } {
  const box = picture(stage, art);
  const room = { h: art.lit.h * box.h, w: art.lit.w * box.w, x: art.lit.x * box.w, y: art.lit.y * box.h };
  const closest = Math.min(3.4, (stage.app.w * (stage.phone ? 0.7 : 0.42)) / room.w);
  const scale = 1 + (closest - 1) * z;
  const cx = lerp(box.x + room.x + room.w / 2, stage.vw / 2, z);
  const cy = lerp(box.y + room.y + room.h / 2, stage.app.y + stage.app.h / 2, z);
  const x = cx - (room.x + room.w / 2) * scale;
  const y = cy - (room.y + room.h / 2) * scale;
  return { room: { h: room.h * scale, w: room.w * scale, x: cx - (room.w * scale) / 2, y: cy - (room.h * scale) / 2 }, scale, x, y };
}
