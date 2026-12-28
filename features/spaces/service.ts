import type { StatusTone } from "@/components/base/status-pill";
import type { DeskAsk, PlannerColour, PlannerDesk } from "@/components/screens/space-planner";
import type { MemberPortalProps, PortalBooking, PortalBusy, PortalEvent, PortalGuest, PortalInvoice, PortalPerson, PortalRoom } from "@/components/screens/member-portal";
import { bookingsService } from "@/features/bookings/service";
import type { Booking } from "@/features/bookings/types";
import { clientsService } from "@/features/clients/service";
import { inboxService, workspaceAt } from "@/features/shell/inbox-service";
import { createMockStore, latency } from "@/lib/mock/store";
import { hash } from "@/lib/names";
import { floorHref } from "./links";
import { LOCATIONS, NOTICES, ROOM_HOURS, rateFor, seedFloor, seedPortal, TODAY, TONES } from "./mock-seed";
import type { FloorData, FloorState, PortalCompanyOption, PortalData, PortalState } from "./types";

/** What spaces need from a backend. Swap `spacesService` for a real one. */
export interface SpacesService {
  // Floor plan
  /** Every building, floor, desk, office and ask, on the member companies Clients has, with how the plan was left. */
  floor(): Promise<FloorData>;
  /** Keeps every desk that changed, in full: assign, hold, release, move, swap, out of order and their undo. */
  changeDesks(desks: PlannerDesk[]): Promise<void>;
  /** Keeps asks as placing desks counted them off, or an undo put them back. One fully placed goes in the inbox. */
  changeAsks(asks: DeskAsk[]): Promise<void>;
  /** Lets an office to a company (by the screen's id), or frees it with null. Says so in the inbox. */
  letOffice(officeId: string, member: string | null): Promise<void>;
  /** Keeps the building, a building's floor or the colouring for the next visit. */
  setFloorPrefs(prefs: { location?: string; floor?: { location: string; floor: string }; colour?: PlannerColour }): Promise<void>;

  // Member portal
  /** The companies a portal can be previewed for, and the one shown last. */
  portalCompanies(): Promise<{ companies: PortalCompanyOption[]; last: string | null }>;
  /** A company's portal as its main contact sees it: desks from the plan, rooms and bookings from Bookings, invoices from Clients. */
  portal(clientId: string): Promise<PortalData | null>;
  /** Books a room through Bookings, or puts back a cancelled one for undo. Throws when Bookings refuses it. */
  book(clientId: string, booking: PortalBooking): Promise<void>;
  /** Cancels a booking in Bookings. One cancelled late keeps its hours here. */
  cancelBooking(clientId: string, booking: PortalBooking, late: boolean): Promise<void>;
  /** Adds a guest, or puts back a cancelled visit for undo. */
  saveGuest(clientId: string, guest: PortalGuest): Promise<void>;
  cancelGuest(clientId: string, guestId: string): Promise<void>;
  removeGuest(clientId: string, guestId: string): Promise<void>;
  guestArrived(clientId: string, guestId: string, at: string): Promise<void>;
  /** Keeps the whole team after an invite, role, desk or card change, a removal or their undo. */
  setTeam(clientId: string, team: PortalPerson[]): Promise<void>;
  /** Adds a desk to the plan; it waits as an ask on the floor plan. */
  addDesk(clientId: string, label: string): Promise<void>;
  removeDesk(clientId: string, label: string): Promise<void>;
  setGoing(clientId: string, eventId: string, going: boolean): Promise<void>;
  dismissNotice(clientId: string, noticeId: string, dismissed: boolean): Promise<void>;
  /** Keeps the card's brand, last four digits, name and expiry; never a number. */
  setCard(clientId: string, card: MemberPortalProps["card"]): Promise<void>;
  /** Keeps the company shown, for the next visit. */
  setPortalCompany(clientId: string): Promise<void>;
}

const floorStore = createMockStore<FloorState>("spaces-floor", seedFloor);
const portalStore = createMockStore<{ last: string | null; companies: Record<string, PortalState> }>("spaces-portal", () => ({ companies: {}, last: null }));

const PALETTE: StatusTone[] = ["blue", "teal", "violet", "pink", "green", "amber", "orange"];
const COLOURS = new Set<PlannerColour>(["member", "status", "use"]);
const pad = (n: number) => String(n).padStart(2, "0");
const localDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** Today on this device, never before the demo's day. */
const today = () => {
  const real = localDay(new Date());
  return real > TODAY ? real : TODAY;
};
const clock = () => {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const toMinutes = (t: string) => {
  const [h = 0, m = 0] = t.trim().split(":").map(Number);
  return h * 60 + m;
};
const hm = (m: number) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
const isTime = (t: string) => /^\d{2}:\d{2}$/.test(t);
const isDay = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`));

// Floor plan

/** Names and ids both ways: the plan keeps names, the screen takes the client's id. */
async function companies() {
  const list = await clientsService.list();
  const live = list.rows.filter((c) => !c.archived);
  return { byId: new Map(live.map((c) => [c.id, c.name])), byName: new Map(live.map((c) => [c.name, c.id])), rows: live };
}
type Names = Awaited<ReturnType<typeof companies>>;
const idOf = (names: Names, name: string | undefined) => (name ? (names.byName.get(name) ?? name) : undefined);
const nameOf = (names: Names, id: string | undefined) => (id ? (names.byId.get(id) ?? id) : undefined);

const deskLabelsOf = (state: FloorState, company: string) => state.desks.filter((d) => d.member === company && d.state !== "out").map((d) => d.label);
const officeName = (state: FloorState, id: string) => state.zones.find((z) => z.id === id)?.name ?? "the office";
const locationName = (id: string) => LOCATIONS.find((l) => l.id === id)?.name;
const locationOfFloor = (floor: string) => LOCATIONS.find((l) => l.floors.some((f) => f.id === floor));

// Portal

const blankPortal = (): PortalState => ({ added: [], booked: {}, dismissed: [], going: [], guests: [], late: [], rooms: {}, spent: {} });
function portalOf(name: string): PortalState {
  return portalStore.read().companies[name] ?? blankPortal();
}
function changePortal(name: string, change: (p: PortalState) => PortalState) {
  portalStore.update((s) => ({ ...s, companies: { ...s.companies, [name]: change(s.companies[name] ?? blankPortal()) } }));
}
async function companyName(clientId: string) {
  const detail = await clientsService.get(clientId);
  if (!detail || detail.client.archived) throw new Error("That client is no longer here.");
  return detail.client.name;
}

/** Every day a calendar booking takes from `from` on, repeats included, skipped days left out. */
function daysOf(b: Booking, from: string, to: string): string[] {
  const out: string[] = [];
  const until = b.repeat?.until ?? b.start;
  for (let s = b.start; s <= until; s = addDays(s, 7)) {
    const moved = b.overrides?.[s];
    if (moved === "skip") continue;
    const day = moved ?? s;
    const length = b.end ? Math.round((Date.parse(`${b.end}T00:00:00Z`) - Date.parse(`${b.start}T00:00:00Z`)) / 86_400_000) : 0;
    for (let i = 0; i <= length; i++) {
      const d = addDays(day, i);
      if (d >= from && d <= to) out.push(d);
    }
  }
  return out;
}
/** A booking's hours, or the whole day for works and all-day bookings. */
function hoursOf(b: Booking): [string, string] {
  if (b.kind === "maintenance" || !b.time || b.time === "All day") return ["00:00", "23:59"];
  const [from = "", to] = b.time.split("–");
  const start = toMinutes(from);
  const end = to ? toMinutes(to) : start + 60;
  return [hm(start), end <= start ? "23:59" : hm(end)];
}
/** Portal booking ids for calendar bookings: the booking's own id, with the day for a series. */
const occurrenceId = (b: Booking, day: string) => (b.repeat ? `${b.id}@${day}` : b.id);
/** The calendar booking and day a portal booking id names. */
function calendarOf(p: PortalState, id: string): { id: string; day?: string } {
  const kept = p.booked[id];
  if (kept) return { id: kept };
  const [base = id, day] = id.split("@");
  return { day, id: base };
}

async function rooms(): Promise<PortalRoom[]> {
  const board = await bookingsService.rooms();
  return board.locations.flatMap((loc) => loc.rooms.map((r) => ({ id: `${loc.id}:${r.id}`, location: loc.name, name: r.name, rate: rateFor(r.seats), screen: r.has.includes("Screen"), seats: r.seats })));
}
/** A room for a calendar booking that never named one, the same every read. */
const roomFor = (list: PortalRoom[], location: string, key: string) => {
  const here = list.filter((r) => r.location === location);
  return here[hash(key) % Math.max(1, here.length)];
};

const MONTH_LABEL = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en", { month: "long", timeZone: "UTC" });

export const spacesService: SpacesService = {
  // Floor plan

  async floor() {
    await latency();
    const [state, names] = [floorStore.read(), await companies()];
    const used = new Set([...state.desks.map((d) => d.member), ...state.zones.map((z) => z.member), ...state.asks.map((a) => a.member)].filter((m): m is string => !!m));
    const members = [...names.rows.map((c) => c.name), ...[...used].filter((n) => !names.byName.has(n))].map((name, i) => ({ id: idOf(names, name) as string, name, tone: TONES[name] ?? PALETTE[i % PALETTE.length] }));
    const location = state.prefs.location ?? undefined;
    return {
      asks: state.asks.map((a) => ({ ...a, member: idOf(names, a.member) as string })),
      colour: state.prefs.colour,
      desks: state.desks.map((d) => ({ ...d, member: idOf(names, d.member) })),
      floor: location ? state.prefs.floors[location] : undefined,
      location,
      locations: LOCATIONS,
      members,
      today: today(),
      zones: state.zones.map((z) => ({ ...z, member: idOf(names, z.member) })),
    };
  },
  async changeDesks(desks) {
    await latency();
    const names = await companies();
    const known = new Set(floorStore.read().desks.map((d) => d.id));
    if (desks.some((d) => !known.has(d.id))) throw new Error("One of those desks is no longer on the plan.");
    const by = new Map(desks.map((d) => [d.id, { ...d, member: nameOf(names, d.member) }]));
    floorStore.update((s) => ({ ...s, desks: s.desks.map((d) => by.get(d.id) ?? d) }));
  },
  async changeAsks(asks) {
    await latency();
    const names = await companies();
    const before = new Map(floorStore.read().asks.map((a) => [a.id, a]));
    const by = new Map(asks.map((a) => [a.id, { ...a, desks: Math.max(0, a.desks), member: nameOf(names, a.member) as string }]));
    floorStore.update((s) => ({ ...s, asks: [...s.asks.map((a) => by.get(a.id) ?? a), ...[...by.values()].filter((a) => !before.has(a.id))] }));
    for (const ask of by.values()) {
      const key = `spaces:ask:${ask.id}`;
      if (ask.desks === 0 && (before.get(ask.id)?.desks ?? 0) > 0) void inboxService.post({ href: floorHref(), icon: "kept", key, module: "spaces", read: true, text: `You placed every desk ${ask.member} asked for`, workspace: workspaceAt(locationName(ask.location)) ?? null });
      else if (ask.desks > 0) void inboxService.withdraw(key);
    }
  },
  async letOffice(officeId, member) {
    await latency();
    const names = await companies();
    const state = floorStore.read();
    const office = state.zones.find((z) => z.id === officeId && z.kind === "office");
    if (!office) throw new Error("That office is no longer on the plan.");
    const company = nameOf(names, member ?? undefined);
    floorStore.update((s) => ({ ...s, zones: s.zones.map((z) => (z.id === officeId ? { ...z, member: company } : z)) }));
    const key = `spaces:office:${officeId}`;
    const where = locationOfFloor(office.floor)?.name;
    if (company) void inboxService.post({ href: floorHref(), icon: "kept", key, module: "spaces", read: true, text: `You let ${officeName(state, officeId)} at ${where} to ${company}`, workspace: workspaceAt(where) ?? null });
    else void inboxService.withdraw(key);
  },
  async setFloorPrefs(prefs) {
    floorStore.update((s) => ({
      ...s,
      prefs: {
        colour: prefs.colour && COLOURS.has(prefs.colour) ? prefs.colour : s.prefs.colour,
        floors: prefs.floor ? { ...s.prefs.floors, [prefs.floor.location]: prefs.floor.floor } : s.prefs.floors,
        location: prefs.location ?? prefs.floor?.location ?? s.prefs.location,
      },
    }));
  },

  // Member portal

  async portalCompanies() {
    await latency();
    const names = await companies();
    const last = portalStore.read().last;
    return { companies: names.rows.map((c) => ({ id: c.id, location: c.location, name: c.name })), last: last && names.byId.has(last) ? last : null };
  },
  async portal(clientId) {
    await latency();
    const detail = await clientsService.get(clientId);
    if (!detail || detail.client.archived) return null;
    const { client, record } = detail;
    const name = client.name;
    const day = today();
    const horizon = addDays(day, 62);
    const [all, roomList] = await Promise.all([bookingsService.list(), rooms()]);
    const floor = floorStore.read();

    // People: the client's contacts, the main one signed in, until the portal changes them.
    const contacts = record.contacts;
    const main = contacts.find((c) => c.main) ?? contacts[0];
    const hosts = contacts.map((c) => c.id);
    if (!portalStore.read().companies[name]) changePortal(name, () => seedPortal(name, client.location, hosts, day));
    const p = portalOf(name);
    const desks = [...deskLabelsOf(floor, name), ...p.added];
    const team: PortalPerson[] =
      p.team ??
      contacts.map((c, i) => ({
        card: c.invited ? "none" : hash(c.id) % 5 === 0 ? "requested" : "active",
        desk: desks[i],
        email: c.email,
        id: c.id,
        invited: c.invited || undefined,
        name: c.name,
        role: c.main || /office manager|coo|founder/i.test(c.role) ? "admin" : "member",
      }));

    // Bookings: this company's room bookings in Bookings from today on; everyone else's are busy.
    const mine: PortalBooking[] = [];
    const busy: PortalBusy[] = [];
    const usedEarlier: Record<string, number> = {};
    for (const b of all.bookings) {
      if (b.cancelled) continue;
      const [start, end] = hoursOf(b);
      const ours = b.member === name && b.kind === "room" && b.time?.includes("–");
      for (const d of daysOf(b, addDays(day, -31), horizon)) {
        if (ours && d < day) {
          const m = d.slice(0, 7);
          usedEarlier[m] = (usedEarlier[m] ?? 0) + (toMinutes(end) - toMinutes(start)) / 60;
          continue;
        }
        if (d < day) continue;
        if (ours) {
          const kept = p.rooms[b.id];
          const room = roomList.find((r) => r.id === kept?.roomId) ?? roomFor(roomList, b.location, b.id);
          if (room) mine.push({ by: kept?.by ?? main?.id ?? "", date: d, end, id: Object.entries(p.booked).find(([, cal]) => cal === b.id)?.[0] ?? occurrenceId(b, d), roomId: room.id, start, title: b.title });
        } else if (b.kind === "room" || b.kind === "tour") {
          const room = roomFor(roomList, b.location, b.id);
          if (room) busy.push({ date: d, end, roomId: room.id, start });
        } else {
          // Events and works hold every room of their location.
          for (const r of roomList.filter((x) => x.location === b.location)) busy.push({ date: d, end, roomId: r.id, start });
        }
      }
    }
    // Today's room board knows exactly which room each booking holds.
    const board = await bookingsService.rooms();
    for (const loc of board.locations) for (const b of loc.bookings) if (b.who !== name) busy.push({ date: day, end: hm(b.end), roomId: `${loc.id}:${b.room}`, start: hm(b.start) });

    const spent = Object.fromEntries([...new Set([...Object.keys(p.spent), ...Object.keys(usedEarlier)])].map((m) => [m, (p.spent[m] ?? 0) + (usedEarlier[m] ?? 0)]));

    const events: PortalEvent[] = all.bookings
      .filter((b) => b.kind === "event" && b.member === "Meridian Works" && !b.cancelled && b.start >= day && b.start <= horizon)
      .map((b) => ({ date: b.start, going: 8 + (hash(b.id) % 40) + (p.going.includes(b.id) ? 1 : 0), id: b.id, location: b.location, start: hoursOf(b)[0], title: b.title }));

    const invoices: PortalInvoice[] = record.invoices
      .filter((i) => i.status !== "draft")
      .map((i) => ({
        amount: i.amount,
        date: i.issued,
        due: i.due,
        id: i.id,
        items: [{ amount: i.amount, label: `${client.plan} × ${client.seats.total}, ${MONTH_LABEL(i.issued)}` }],
        number: i.number,
        status: i.status === "paid" ? "paid" : i.issued > day ? "upcoming" : "due",
      }));
    const method = record.paymentMethod;
    const [mm = "01", yy = "30"] = (method?.expires ?? "01/30").split("/");
    const card = p.card ?? { brand: method?.brand ?? "Visa", expires: `20${yy}-${mm}`, last4: method?.last4 ?? "0000", name: main?.name ?? name };

    return {
      bookings: [...mine, ...p.late.filter((b) => b.date >= day)],
      busy,
      card,
      checkIns: p.guests
        .filter((g) => g.status === "expected" && g.date === day)
        .slice(0, 1)
        .map((g) => ({ after: 9_000, at: clock(), guestId: g.id })),
      clientId,
      company: {
        deskPrice: Math.round(client.mrr / Math.max(1, client.seats.total)),
        desks,
        location: client.location,
        monthly: client.mrr,
        name,
        plan: client.plan,
        renews: client.renews,
        roomHours: ROOM_HOURS[client.plan] ?? 8,
      },
      currency: "EUR",
      events,
      going: p.going,
      guests: p.guests,
      invoices,
      locations: [client.location, ...LOCATIONS.map((l) => l.name).filter((l) => l !== client.location)],
      notices: NOTICES.filter((n) => !p.dismissed.includes(n.id)),
      now: clock(),
      rooms: roomList,
      spent,
      team,
      today: day,
      you: main?.id ?? team[0]?.id ?? "",
    };
  },
  async book(clientId, booking) {
    await latency();
    const name = await companyName(clientId);
    const p = portalOf(name);
    const at = calendarOf(p, booking.id);
    const late = p.late.some((b) => b.id === booking.id);
    // Undo of a cancel: the booking is still in Bookings, cancelled or skipped.
    const known = (await bookingsService.list()).bookings.find((b) => b.id === at.id);
    if (known && (known.cancelled || late || (at.day && known.overrides?.[at.day] === "skip"))) {
      if (at.day && known.repeat) await bookingsService.setOccurrence(known.id, at.day, null);
      else await bookingsService.restore(known.id);
      changePortal(name, (x) => ({ ...x, late: x.late.filter((b) => b.id !== booking.id) }));
      return;
    }
    if (known) return;
    if (!isDay(booking.date) || !isTime(booking.start) || !isTime(booking.end) || booking.end <= booking.start) throw new Error("That booking's time can't be read.");
    const room = (await rooms()).find((r) => r.id === booking.roomId);
    if (!room) throw new Error("That room is no longer bookable.");
    const made = await bookingsService.create({ days: 1, from: toMinutes(booking.start), kind: "room", location: room.location, member: name, repeats: 0, start: booking.date, title: booking.title.trim() || `${room.name} booking`, to: toMinutes(booking.end) });
    changePortal(name, (x) => ({ ...x, booked: { ...x.booked, [booking.id]: made.id }, rooms: { ...x.rooms, [made.id]: { by: booking.by, roomId: room.id } } }));
  },
  async cancelBooking(clientId, booking, late) {
    await latency();
    const name = await companyName(clientId);
    const at = calendarOf(portalOf(name), booking.id);
    const known = (await bookingsService.list()).bookings.find((b) => b.id === at.id);
    if (!known) throw new Error("That booking is no longer in Bookings.");
    if (at.day && known.repeat) await bookingsService.setOccurrence(known.id, at.day, "skip");
    else await bookingsService.cancel(known.id);
    if (late) changePortal(name, (x) => ({ ...x, late: [...x.late.filter((b) => b.id !== booking.id), { ...booking, late: true }] }));
  },
  async saveGuest(clientId, guest) {
    await latency();
    if (!guest.name.trim()) throw new Error("Add the guest's name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guest.email.trim())) throw new Error("That email can't take an arrival note.");
    if (!isDay(guest.date) || !isTime(guest.time)) throw new Error("Pick a day and a time.");
    const name = await companyName(clientId);
    changePortal(name, (x) => ({ ...x, guests: x.guests.some((g) => g.id === guest.id) ? x.guests.map((g) => (g.id === guest.id ? guest : g)) : [...x.guests, guest] }));
  },
  async cancelGuest(clientId, guestId) {
    const name = await companyName(clientId);
    changePortal(name, (x) => ({ ...x, guests: x.guests.map((g) => (g.id === guestId ? { ...g, status: "cancelled" } : g)) }));
  },
  async removeGuest(clientId, guestId) {
    const name = await companyName(clientId);
    changePortal(name, (x) => ({ ...x, guests: x.guests.filter((g) => g.id !== guestId) }));
  },
  async guestArrived(clientId, guestId, at) {
    const name = await companyName(clientId);
    changePortal(name, (x) => ({ ...x, guests: x.guests.map((g) => (g.id === guestId ? { ...g, arrivedAt: at, status: "arrived" } : g)) }));
  },
  async setTeam(clientId, team) {
    await latency();
    if (!team.some((t) => t.role === "admin" && !t.invited)) throw new Error("Keep at least one admin who has signed in.");
    const name = await companyName(clientId);
    changePortal(name, (x) => ({ ...x, team }));
  },
  async addDesk(clientId, label) {
    await latency();
    const detail = await clientsService.get(clientId);
    if (!detail) throw new Error("That client is no longer here.");
    const { name, location } = detail.client;
    const where = LOCATIONS.find((l) => l.name === location)?.id ?? LOCATIONS[0]?.id ?? "";
    changePortal(name, (x) => ({ ...x, added: [...x.added.filter((d) => d !== label), label] }));
    // The desk waits on the floor plan as an ask, one more each time.
    const id = `portal-${hash(name).toString(36)}`;
    floorStore.update((s) => {
      const ask = s.asks.find((a) => a.id === id);
      return { ...s, asks: ask ? s.asks.map((a) => (a.id === id ? { ...a, desks: a.desks + 1 } : a)) : [...s.asks, { desks: 1, id, location: where, member: name, note: "From the member portal" }] };
    });
    void inboxService.post({ href: floorHref(), icon: "booked", key: `spaces:portal-desk:${id}`, module: "spaces", text: `${name} asked for another desk`, who: detail.record.contacts.find((c) => c.main)?.name, workspace: workspaceAt(location) ?? null });
  },
  async removeDesk(clientId, label) {
    await latency();
    const name = await companyName(clientId);
    changePortal(name, (x) => ({ ...x, added: x.added.filter((d) => d !== label) }));
    const id = `portal-${hash(name).toString(36)}`;
    floorStore.update((s) => ({ ...s, asks: s.asks.map((a) => (a.id === id ? { ...a, desks: Math.max(0, a.desks - 1) } : a)).filter((a) => a.id !== id || a.desks > 0) }));
    if (!floorStore.read().asks.some((a) => a.id === id)) void inboxService.withdraw(`spaces:portal-desk:${id}`);
  },
  async setGoing(clientId, eventId, going) {
    const name = await companyName(clientId);
    changePortal(name, (x) => ({ ...x, going: going ? [...new Set([...x.going, eventId])] : x.going.filter((e) => e !== eventId) }));
  },
  async dismissNotice(clientId, noticeId, dismissed) {
    const name = await companyName(clientId);
    changePortal(name, (x) => ({ ...x, dismissed: dismissed ? [...new Set([...x.dismissed, noticeId])] : x.dismissed.filter((n) => n !== noticeId) }));
  },
  async setCard(clientId, card) {
    await latency();
    if (!/^\d{4}$/.test(card.last4) || !/^\d{4}-\d{2}$/.test(card.expires)) throw new Error("That card can't be read.");
    const name = await companyName(clientId);
    changePortal(name, (x) => ({ ...x, card: { brand: card.brand, expires: card.expires, last4: card.last4, name: card.name } }));
  },
  async setPortalCompany(clientId) {
    portalStore.update((s) => ({ ...s, last: clientId }));
  },
};
