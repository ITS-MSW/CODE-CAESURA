import { bookingsCalendar as demo } from "@/demo/screens/bookings-calendar";
import { memberDirectory } from "@/demo/screens/member-directory";
import { roomBoard } from "@/demo/screens/room-board";
import { createMockStore, latency } from "@/lib/mock/store";
import type { Booking, BookingKind, BookingOptions, BookingsData, Clash, NewBooking, RoomsData } from "./types";

/** What the bookings area needs from a backend. Swap `bookingsService` for a real one. */
export interface BookingsService {
  /** Every booking, for a calendar that pages through months itself. */
  list(): Promise<BookingsData>;
  /** Bookings with a day in one month, YYYY-MM, repeats included. */
  month(month: string): Promise<Booking[]>;
  /** The booking this one would run into, or null. Never saves. */
  check(input: NewBooking): Promise<Clash | null>;
  /** Saves a booking. Throws when it clashes or a field is wrong. */
  create(input: NewBooking): Promise<Booking>;
  /** Moves a booking, and its repeats, to start on another day. Throws on a clash. */
  move(id: string, start: string): Promise<Booking>;
  cancel(id: string): Promise<void>;
  /** The form's choices. */
  options(): Promise<BookingOptions>;
  /** Today's meeting rooms, per location. */
  rooms(): Promise<RoomsData>;
}

const DAY = 86_400_000;
const KINDS = new Set<BookingKind>(["room", "event", "tour", "maintenance"]);
const bookings = createMockStore<Booking[]>("bookings", () => demo.bookings);
const rooms = createMockStore<RoomsData>("rooms", () => roomBoard);

const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
const addDays = (d: string, n: number) => new Date(ms(d) + n * DAY).toISOString().slice(0, 10);
const diff = (a: string, b: string) => Math.round((ms(b) - ms(a)) / DAY);
const isDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(ms(d));
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC", weekday: "short" });
const clock = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const toMinutes = (t: string) => {
  const [h = 0, m = 0] = t.trim().split(":").map(Number);
  return h * 60 + m;
};

/** The minutes a booking holds on each of its days. Works and all-day bookings hold the day. */
function hours(b: Pick<Booking, "kind" | "time">): [number, number] {
  if (b.kind === "maintenance" || !b.time || b.time === "All day") return [0, 1440];
  const [from = "", to] = b.time.split("–");
  const start = toMinutes(from);
  let end = to ? toMinutes(to) : start + 60;
  if (end <= start) end += 1440;
  return [start, end];
}

/** Each run of days a booking takes, one per weekly repeat. */
function runs(b: Booking): [string, string][] {
  const length = b.end ? diff(b.start, b.end) : 0;
  const out: [string, string][] = [];
  const until = b.repeat?.until ?? b.start;
  for (let s = b.start; s <= until; s = addDays(s, 7)) out.push([s, addDays(s, length)]);
  return out;
}

/** Works close the space to everything; events hold it for their hours. Rooms and tours share it. */
function blocks(a: BookingKind, b: BookingKind) {
  if (a === "maintenance" && b === "maintenance") return false;
  return a === "maintenance" || b === "maintenance" || a === "event" || b === "event";
}

function findClash(next: Booking, all: Booking[]): Clash | null {
  const [from, to] = hours(next);
  for (const other of all) {
    if (other.id === next.id || other.cancelled || other.location !== next.location || !blocks(next.kind, other.kind)) continue;
    const [oFrom, oTo] = hours(other);
    if (oFrom >= to || oTo <= from) continue;
    for (const [s, e] of runs(next)) {
      const hit = runs(other).find(([os, oe]) => os <= e && oe >= s);
      if (!hit) continue;
      const days = hit[0] === hit[1] ? day(hit[0]) : `${day(hit[0])} to ${day(hit[1])}`;
      const when = other.kind === "maintenance" || !other.time ? days : `${days}, ${other.time}`;
      const message = other.kind === "maintenance" ? `${other.location} is closed for ${other.title}, ${days}.` : `Clashes with ${other.title} at ${other.location}, ${when}.`;
      return { id: other.id, message, title: other.title, when };
    }
  }
  return null;
}

/** Turns the form's input into a booking, or explains what is wrong with it. */
function toBooking(input: NewBooking, id: string): Booking {
  const title = input.title.trim().replace(/\s+/g, " ");
  if (!title) throw new Error("Give the booking a title.");
  if (title.length > 60) throw new Error("Keep the title under 60 characters.");
  if (!KINDS.has(input.kind)) throw new Error("Pick what kind of booking it is.");
  if (!demo.locations.includes(input.location)) throw new Error("Pick a location.");
  if (!isDate(input.start)) throw new Error("Pick a day.");
  if (!Number.isInteger(input.days) || input.days < 1 || input.days > 14) throw new Error("A booking runs from 1 to 14 days.");
  if (!Number.isInteger(input.repeats) || input.repeats < 0 || input.repeats > 12) throw new Error("A booking repeats up to 12 weeks.");
  if (input.repeats > 0 && input.days > 7) throw new Error("Only bookings of a week or less can repeat.");
  const allDay = input.from === null || input.to === null;
  if (!allDay && (input.from ?? 0) >= (input.to ?? 0)) throw new Error("End after it starts.");
  const time = input.kind === "maintenance" ? undefined : allDay ? "All day" : input.kind === "tour" && (input.to ?? 0) - (input.from ?? 0) === 60 ? clock(input.from ?? 0) : `${clock(input.from ?? 0)}–${clock(input.to ?? 0)}`;
  const member = input.kind === "maintenance" ? undefined : input.member?.trim() || undefined;
  const booking: Booking = {
    end: input.days > 1 ? addDays(input.start, input.days - 1) : undefined,
    id,
    kind: input.kind,
    location: input.location,
    member,
    repeat: input.repeats > 0 ? { until: addDays(input.start, input.repeats * 7) } : undefined,
    start: input.start,
    tentative: input.tentative || undefined,
    time,
    title,
  };
  // Drop the fields that don't apply, so stored bookings stay as lean as the seed.
  return Object.fromEntries(Object.entries(booking).filter(([, v]) => v !== undefined)) as Booking;
}

function find(id: string): Booking {
  const found = bookings.read().find((b) => b.id === id);
  if (!found) throw new Error("That booking no longer exists.");
  return found;
}

export const bookingsService: BookingsService = {
  cancel: async (id) => {
    await latency();
    if (find(id).cancelled) throw new Error("That booking is already cancelled.");
    bookings.update((all) => all.map((b) => (b.id === id ? { ...b, cancelled: true } : b)));
  },
  check: async (input) => {
    await latency();
    try {
      // An untitled draft can still clash.
      return findClash(toBooking({ ...input, title: input.title.trim() || "Draft" }, "draft"), bookings.read());
    } catch {
      return null;
    }
  },
  create: async (input) => {
    await latency();
    const booking = toBooking(input, `bk-${Date.now().toString(36)}`);
    const clash = findClash(booking, bookings.read());
    if (clash) throw new Error(clash.message);
    bookings.update((all) => [...all, booking]);
    return booking;
  },
  list: async () => {
    await latency();
    return { bookings: bookings.read(), locations: demo.locations, today: demo.today };
  },
  month: async (month) => {
    await latency();
    if (!/^\d{4}-\d{2}$/.test(month)) throw new Error("Months look like 2027-01.");
    const first = `${month}-01`;
    const last = addDays(addDays(first, 31).slice(0, 8).concat("01"), -1);
    return bookings.read().filter((b) => !b.cancelled && runs(b).some(([s, e]) => s <= last && e >= first));
  },
  move: async (id, start) => {
    await latency();
    if (!isDate(start)) throw new Error("Pick a day.");
    const current = find(id);
    if (current.cancelled) throw new Error("A cancelled booking can't move.");
    const delta = diff(current.start, start);
    const moved: Booking = { ...current, end: current.end && addDays(current.end, delta), repeat: current.repeat && { until: addDays(current.repeat.until, delta) }, start };
    const clash = findClash(moved, bookings.read());
    if (clash) throw new Error(clash.message);
    bookings.update((all) => all.map((b) => (b.id === id ? moved : b)));
    return moved;
  },
  options: async () => {
    await latency();
    return { locations: demo.locations, members: ["Meridian Works", ...memberDirectory.members.map((m) => m.name).toSorted()], today: demo.today };
  },
  rooms: async () => {
    await latency();
    return rooms.read();
  },
};
