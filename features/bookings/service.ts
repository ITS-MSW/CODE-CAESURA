import { bookingsCalendar as demo } from "@/demo/screens/bookings-calendar";
import { memberDirectory } from "@/demo/screens/member-directory";
import { roomBoard } from "@/demo/screens/room-board";
import { createMockStore, latency } from "@/lib/mock/store";
import type { Booking, BookingDates, BookingKind, BookingOptions, BookingsData, Clash, NewBooking, RoomsData } from "./types";

/** What the bookings area needs from a backend. Swap `bookingsService` for a real one. */
export interface BookingsService {
  /** Every booking, for a calendar that pages through months itself. */
  list(): Promise<BookingsData>;
  /** Bookings with a day in one month, YYYY-MM, repeats and moved days included. */
  month(month: string): Promise<Booking[]>;
  /** The booking this one would run into, or null. Never saves. */
  check(input: NewBooking): Promise<Clash | null>;
  /** Saves a booking from the form. Throws when it clashes or a field is wrong. */
  create(input: NewBooking): Promise<Booking>;
  /** Saves a booking the calendar made itself, under the calendar's id. Throws on a clash. */
  add(booking: Booking): Promise<Booking>;
  /** Saves a copy of another booking. A copy never repeats. */
  duplicate(copy: Booking, sourceId: string): Promise<Booking>;
  /** Moves a booking, or a whole series, to new dates. Throws when it runs into a booking it wasn't already running into, unless it goes back where it just was. */
  reschedule(id: string, dates: BookingDates): Promise<Booking>;
  rename(id: string, title: string): Promise<void>;
  /** Makes a tentative booking firm. */
  confirm(id: string): Promise<void>;
  /** Makes a booking tentative again. */
  unconfirm(id: string): Promise<void>;
  /** Moves one day of a series by its original date (throws on a clash), skips it, or (null) puts it back in step. */
  setOccurrence(id: string, date: string, override: string | "skip" | null): Promise<void>;
  cancel(id: string): Promise<void>;
  /** Brings a cancelled booking back, as undo does, even if something else was booked over it since. */
  restore(id: string): Promise<void>;
  /** Deletes a booking outright, as when adding it is undone. */
  remove(id: string): Promise<void>;
  /** The form's choices. */
  options(): Promise<BookingOptions>;
  /** Today's meeting rooms, per location. */
  rooms(): Promise<RoomsData>;
}

/**
 * A booking as stored: series keep their moved and skipped days by
 * original date, and a moved booking remembers where it was, so putting
 * it back is never refused.
 */
type StoredBooking = Booking & { overrides?: Record<string, string>; was?: BookingDates };

const DAY = 86_400_000;
const KINDS = new Set<BookingKind>(["room", "event", "tour", "maintenance"]);
const MAX_DAYS = 14;
const MAX_WEEKS = 12;
const bookings = createMockStore<StoredBooking[]>("bookings", () => demo.bookings);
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

/** Each run of days a booking takes, one per weekly repeat, with moved days moved and skipped ones left out. */
function runs(b: StoredBooking): [string, string][] {
  const length = b.end ? diff(b.start, b.end) : 0;
  const out: [string, string][] = [];
  const until = b.repeat?.until ?? b.start;
  for (let s = b.start; s <= until; s = addDays(s, 7)) {
    const moved = b.overrides?.[s];
    if (moved === "skip") continue;
    const from = moved ?? s;
    out.push([from, addDays(from, length)]);
  }
  return out;
}

/** The booking as the calendar takes it. */
function strip({ overrides, was, ...booking }: StoredBooking): Booking {
  void overrides;
  void was;
  return booking;
}
const sameDates = (a: BookingDates, b: BookingDates) => a.start === b.start && a.end === b.end && a.repeat?.until === b.repeat?.until;
const lean = <T extends object>(value: T) => Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T;

/** Works close the space to everything; events hold it for their hours. Rooms and tours share it. */
function blocks(a: BookingKind, b: BookingKind) {
  if (a === "maintenance" && b === "maintenance") return false;
  return a === "maintenance" || b === "maintenance" || a === "event" || b === "event";
}

/** The first booking `next` runs into, leaving out the ids in `known` (ones it already ran into). */
function findClash(next: StoredBooking, all: StoredBooking[], known: ReadonlySet<string> = new Set()): Clash | null {
  const [from, to] = hours(next);
  for (const other of all) {
    if (other.id === next.id || known.has(other.id) || other.cancelled || other.location !== next.location || !blocks(next.kind, other.kind)) continue;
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

const TIME = /^([01]\d|2[0-3]):[0-5]\d(–([01]\d|2[0-3]):[0-5]\d)?$/;

/** Checks a booking the calendar made itself, the way toBooking checks the form. */
function checkBooking(b: Booking): Booking {
  const title = b.title.trim().replace(/\s+/g, " ");
  if (!/^[\w-]{1,40}$/.test(b.id)) throw new Error("That booking has no usable id.");
  if (!title) throw new Error("Give the booking a title.");
  if (title.length > 60) throw new Error("Keep the title under 60 characters.");
  if (!KINDS.has(b.kind)) throw new Error("Pick what kind of booking it is.");
  if (!demo.locations.includes(b.location)) throw new Error("Pick a location.");
  checkDates(b);
  if (b.kind !== "maintenance" && b.time !== undefined && b.time !== "All day" && !TIME.test(b.time)) throw new Error("Times look like 09:00–12:00.");
  const booking: Booking = { ...b, cancelled: undefined, title };
  return Object.fromEntries(Object.entries(booking).filter(([, v]) => v !== undefined)) as Booking;
}

function checkDates({ start, end, repeat }: BookingDates) {
  if (!isDate(start)) throw new Error("Pick a day.");
  if (end !== undefined && (!isDate(end) || end < start)) throw new Error("End on or after the first day.");
  if (end && diff(start, end) >= MAX_DAYS) throw new Error(`A booking runs from 1 to ${MAX_DAYS} days.`);
  if (repeat && (!isDate(repeat.until) || repeat.until < start)) throw new Error("Repeat until a day after the first.");
  if (repeat && diff(start, repeat.until) > MAX_WEEKS * 7) throw new Error(`A booking repeats up to ${MAX_WEEKS} weeks.`);
  if (repeat && end && diff(start, end) >= 7) throw new Error("Only bookings of a week or less can repeat.");
}

/** Every booking this one runs into now. */
function clashesOf(booking: StoredBooking, all: StoredBooking[]) {
  const known = new Set<string>();
  for (let hit = findClash(booking, all); hit; hit = findClash(booking, all, known)) known.add(hit.id);
  return known;
}

/** Saves a change to one booking; with `check`, only if it doesn't run into a booking it wasn't already running into. */
function replace(next: StoredBooking, check = false) {
  const all = bookings.read();
  const current = all.find((b) => b.id === next.id);
  const clash = check ? findClash(next, all, current ? clashesOf(current, all) : undefined) : null;
  if (clash) throw new Error(clash.message);
  const clean = lean(next);
  bookings.write(all.map((b) => (b.id === next.id ? clean : b)));
  return clean;
}

function find(id: string): StoredBooking {
  const found = bookings.read().find((b) => b.id === id);
  if (!found) throw new Error("That booking no longer exists.");
  return found;
}

export const bookingsService: BookingsService = {
  add: async (input) => {
    await latency();
    const booking = checkBooking(input);
    const all = bookings.read();
    if (all.some((b) => b.id === booking.id)) throw new Error("That booking is already saved.");
    const clash = findClash(booking, all);
    if (clash) throw new Error(clash.message);
    bookings.write([...all, booking]);
    return booking;
  },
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
    return { bookings: bookings.read().map(strip), locations: demo.locations, today: demo.today };
  },
  month: async (month) => {
    await latency();
    if (!/^\d{4}-\d{2}$/.test(month)) throw new Error("Months look like 2027-01.");
    const first = `${month}-01`;
    const last = addDays(addDays(first, 31).slice(0, 8).concat("01"), -1);
    return bookings
      .read()
      .filter((b) => !b.cancelled && runs(b).some(([s, e]) => s <= last && e >= first))
      .map(strip);
  },
  options: async () => {
    await latency();
    return { locations: demo.locations, members: ["Meridian Works", ...memberDirectory.members.map((m) => m.name).toSorted()], today: demo.today };
  },
  rooms: async () => {
    await latency();
    return rooms.read();
  },
  confirm: async (id) => {
    await latency();
    const current = find(id);
    if (current.cancelled) throw new Error("A cancelled booking can't be confirmed.");
    const { tentative, ...firm } = current;
    void tentative;
    replace(firm);
  },
  duplicate: async (copy, sourceId) => {
    await latency();
    const source = find(sourceId);
    if (source.cancelled) throw new Error("A cancelled booking can't be copied.");
    if (copy.repeat) throw new Error("A copy never repeats.");
    const booking = checkBooking(copy);
    const all = bookings.read();
    if (all.some((b) => b.id === booking.id)) throw new Error("That booking is already saved.");
    const clash = findClash(booking, all);
    if (clash) throw new Error(clash.message);
    bookings.write([...all, booking]);
    return booking;
  },
  remove: async (id) => {
    await latency();
    find(id);
    bookings.update((all) => all.filter((b) => b.id !== id));
  },
  rename: async (id, title) => {
    await latency();
    const clean = title.trim().replace(/\s+/g, " ");
    if (!clean) throw new Error("Give the booking a title.");
    if (clean.length > 60) throw new Error("Keep the title under 60 characters.");
    find(id);
    bookings.update((all) => all.map((b) => (b.id === id ? { ...b, title: clean } : b)));
  },
  reschedule: async (id, dates) => {
    await latency();
    checkDates(dates);
    const current = find(id);
    if (current.cancelled) throw new Error("A cancelled booking can't move.");
    if (!!dates.repeat !== !!current.repeat) throw new Error("Moving a booking can't change whether it repeats.");
    const back = current.was && sameDates(current.was, dates);
    const moved: StoredBooking = { ...current, end: dates.end, repeat: dates.repeat, start: dates.start, was: { end: current.end, repeat: current.repeat, start: current.start } };
    return strip(replace(moved, !back));
  },
  restore: async (id) => {
    await latency();
    const current = find(id);
    if (!current.cancelled) throw new Error("That booking isn't cancelled.");
    const { cancelled, ...back } = current;
    void cancelled;
    replace(back);
  },
  setOccurrence: async (id, date, override) => {
    await latency();
    const current = find(id);
    if (!current.repeat) throw new Error("Only a repeating booking has days to move one by one.");
    if (current.cancelled) throw new Error("A cancelled booking can't change.");
    const series = runs({ ...current, overrides: undefined }).map(([s]) => s);
    if (!series.includes(date)) throw new Error("That day isn't part of the series.");
    if (override !== null && override !== "skip" && !isDate(override)) throw new Error("Pick a day.");
    const { [date]: old, ...rest } = current.overrides ?? {};
    void old;
    const overrides = override === null ? rest : { ...rest, [date]: override };
    // Only a day moved somewhere new can run into another booking; skipping it or putting it back in step can't be refused.
    if (override !== null && override !== "skip") {
      const length = current.end ? diff(current.start, current.end) : 0;
      const clash = findClash({ ...current, end: length ? addDays(override, length) : undefined, overrides: undefined, repeat: undefined, start: override }, bookings.read());
      if (clash) throw new Error(clash.message);
    }
    replace({ ...current, overrides: Object.keys(overrides).length ? overrides : undefined });
  },
  unconfirm: async (id) => {
    await latency();
    const current = find(id);
    if (current.kind === "maintenance") throw new Error("Works can't be tentative.");
    replace({ ...current, tentative: true });
  },
};
