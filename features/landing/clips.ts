import type { Rect } from "./geometry";

/*
 * Fly-through clips, scrubbed by scroll in place of the still picture's
 * camera. One per move in `timeline.ts`, in order: building to reception, to
 * the meeting room, to the back office, then back out to the whole building.
 * Each starts on the frame the one before it ended on.
 */

export interface ClipSet {
  /** Under `public/landing/video/`, one per move. */
  files: readonly [string, string, string, string];
  /** Where the room sits in the last frame of clips 1 to 3, as fractions of the frame. */
  windows: readonly [Rect, Rect, Rect];
  /** Where the three rooms sit in the last frame of clip 4, to light them there. */
  rooms: readonly [Rect, Rect, Rect];
}

/** Null until all four clips of both themes are in: half a set would jump between camera and video. */
export const CLIPS: { dark: ClipSet; light: ClipSet } | null = null;
