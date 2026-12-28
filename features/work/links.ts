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
export const docsHref = (show?: "files") => `/work?view=docs${show ? `&show=${show}` : ""}`;
export const docHref = (id: string) => `/work/docs/${encodeURIComponent(id)}`;

/** The page a linked record opens: its record in clients, leads or contracts, or its month in bookings. */
export function recordHref(record: WorkRecord, bookingMonth?: string) {
  const id = encodeURIComponent(record.id);
  if (record.kind === "client") return `/clients/${id}`;
  if (record.kind === "lead") return `/leads/${id}`;
  if (record.kind === "contract") return `/contracts/${id}`;
  return bookingMonth ? `/bookings?month=${bookingMonth}` : "/bookings";
}
