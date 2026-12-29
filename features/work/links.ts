import type { WorkRecord } from "./types";

/**
 * Where the work area sends people, in this module and in others. Only
 * addresses cross modules here; records are read through `records.ts`.
 */

export const WORK_HREF = "/work";
export const taskHref = (id: string) => `/work?task=${encodeURIComponent(id)}`;
export const noteHref = (id: string) => `/work?view=notes&note=${encodeURIComponent(id)}`;
/** The week a meeting is in, by its Monday. */
export const meetingsHref = (monday?: string) => `/work?view=meetings${monday ? `&week=${monday}` : ""}`;
/** Timeline tasks' ids start with this, so `?task=` alone tells the board's from the timeline's. */
export const TIMELINE_ID = "tl-";
export const isTimelineTask = (id: string) => id.startsWith(TIMELINE_ID);
/** The timeline, on one of its tasks. */
export const timelineHref = (id?: string) => `/work?view=timeline${id ? `&task=${encodeURIComponent(id)}` : ""}`;
export const boardHref = (id?: string) => `/work?view=boards${id ? `&board=${encodeURIComponent(id)}` : ""}`;
export const docsHref = (show?: "files") => `/work?view=docs${show ? `&show=${show}` : ""}`;
export const docHref = (id: string) => `/work/docs/${encodeURIComponent(id)}`;
/** A written document shows in the media library as a file with this id prefix. */
export const DOC_FILE = "doc:";
export const isDocFile = (id: string) => id.startsWith(DOC_FILE);

/** The page a linked record opens: its record in clients, leads or contracts, or its month in bookings. */
export function recordHref(record: WorkRecord, bookingMonth?: string) {
  const id = encodeURIComponent(record.id);
  if (record.kind === "client") return `/clients/${id}`;
  if (record.kind === "lead") return `/leads/${id}`;
  if (record.kind === "contract") return `/contracts/${id}`;
  return bookingMonth ? `/bookings?month=${bookingMonth}` : "/bookings";
}
