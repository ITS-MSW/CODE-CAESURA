import type { BookingKind, BookingsCalendarProps, CalendarBooking } from "@/components/screens/bookings-calendar";
import type { RoomBoardProps, RoomBooking } from "@/components/screens/room-board";

export type { BookingKind, RoomBooking };
export type Booking = CalendarBooking;

/** When a booking, or a whole series, runs. */
export type BookingDates = Pick<Booking, "start" | "end" | "repeat">;

/** Everything the month calendar needs. It pages through months itself. */
export type BookingsData = Omit<BookingsCalendarProps, "className">;

/** One location's meeting rooms for the day. */
export type RoomsData = Omit<RoomBoardProps, "className">;

export interface NewBooking {
  title: string;
  kind: BookingKind;
  location: string;
  member?: string;
  /** First day, YYYY-MM-DD. */
  start: string;
  /** How many days it runs, 1 for a single day. */
  days: number;
  /** Minutes from midnight, or null for all day. */
  from: number | null;
  to: number | null;
  /** Repeats weekly this many more times. 0 for a one-off. */
  repeats: number;
  tentative?: boolean;
  /** The day it was first meant for, when that clashed and the next free day was picked instead. */
  clashedOn?: string;
}

/** The booking a new one would run into, and when. */
export interface Clash {
  id: string;
  title: string;
  /** "Wed 16 Dec, 18:00–22:00" */
  when: string;
  message: string;
  /** The first later day it would fit, YYYY-MM-DD, looking up to eight weeks ahead. */
  next?: string;
}

/** What the new-booking form offers. */
export interface BookingOptions {
  locations: string[];
  members: string[];
  today: string;
}
