import { dataViewToday } from "@/demo/data-view";
import { memberPortal } from "@/demo/screens/member-portal";
import { spacePlanner } from "@/demo/screens/space-planner";
import type { StatusTone } from "@/components/base/status-pill";
import { hash } from "@/lib/names";
import type { FloorState, PortalGuest, PortalState } from "./types";

/**
 * What spaces start with: the planner demo's floors, with every desk,
 * office and ask moved onto the member companies Clients has, and an
 * empty portal for each company that fills from Clients and Bookings.
 */

export const TODAY = dataViewToday;

/** The demo's planner ids that aren't clients here, and who sits there instead. */
const STAND_IN: Record<string, string | null> = { m20: null, m21: "Riviera Labs" };
const NAME = new Map(spacePlanner.members.map((m) => [m.id, m.id in STAND_IN ? STAND_IN[m.id] : m.name]));
const nameOf = (id: string | undefined) => (id ? (NAME.get(id) ?? undefined) : undefined);

/** Each company's colour on the plan, as the demo has it. */
export const TONES: Record<string, StatusTone> = Object.fromEntries(spacePlanner.members.filter((m) => !(m.id in STAND_IN) && m.tone).map((m) => [m.name, m.tone as StatusTone]));

export function seedFloor(): FloorState {
  return {
    asks: spacePlanner.asks.map((a) => ({ ...a, member: nameOf(a.member) ?? a.member, note: a.member === "m21" ? "Second team in February" : a.note })).filter((a) => !a.member.startsWith("m")),
    desks: spacePlanner.desks.map((d) => {
      const member = nameOf(d.member);
      return member ? { ...d, member } : { ...d, member: undefined, since: undefined, state: d.state === "reserved" ? undefined : d.state };
    }),
    prefs: { colour: "member", floors: {}, location: null },
    zones: spacePlanner.zones.map((z) => ({ ...z, member: nameOf(z.member) })),
  };
}
export const LOCATIONS = spacePlanner.locations;

// Portal

const FIRST = ["Elif Şahin", "Marta Duarte", "Piotr Zieliński", "Astrid Lindqvist", "Samuel Okafor", "Hana Sato", "Lucas Weber", "Priya Nair", "Daniel Ortega", "Chloé Martin"];
const FIRMS = ["Bay Capital", "Studio Norte", "Kowal Legal", undefined, "Delta Partners", undefined, "Harbour Ventures"];
const pad = (n: number) => String(n).padStart(2, "0");
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]+/g, ".");

/** A few visitors for a company's people, today and this week. */
function seedGuests(company: string, location: string, hosts: string[], today: string): PortalGuest[] {
  if (!hosts.length) return [];
  const h = hash(company);
  return [0, 1, 2].map((i) => {
    const name = FIRST[(h + i * 3) % FIRST.length] ?? "Guest";
    const firm = FIRMS[(h + i) % FIRMS.length];
    const day = i === 0 ? today : addDays(today, i + 1);
    const time = `${pad(9 + ((h + i * 5) % 7))}:${i % 2 ? "30" : "15"}`;
    return {
      company: firm,
      date: day,
      email: `${plain(name)}@${firm ? `${plain(firm).replace(/\./g, "")}.com` : "gmail.com"}`,
      host: hosts[(h + i) % hosts.length] as string,
      id: `g-${h.toString(36)}-${i}`,
      location,
      name,
      status: "expected",
      time,
    };
  });
}

/** A company's portal the first time it is opened. */
export function seedPortal(company: string, location: string, hosts: string[], today: string): PortalState {
  const h = hash(company);
  const month = today.slice(0, 7);
  const last = addDays(`${month}-01`, -1).slice(0, 7);
  return {
    added: [],
    booked: {},
    dismissed: [],
    going: h % 2 ? [memberPortal.events[0]?.id ?? ""].filter(Boolean) : [],
    guests: seedGuests(company, location, hosts, today),
    late: [],
    rooms: {},
    spent: { [last]: 8 + (h % 14), [month]: 3 + (h % 9) },
  };
}

export const NOTICES = memberPortal.notices;
/** Meeting room hours each plan includes every month. */
export const ROOM_HOURS: Record<string, number> = { "Dedicated desk": 10, "Enterprise suite": 40, "Hot desk": 4, "Private office": 20, Studio: 16, "Virtual office": 2 };
/** Price an hour once the allowance is used, by seats. */
export const rateFor = (seats: number) => (seats <= 3 ? 15 : seats <= 6 ? 25 : seats <= 10 ? 35 : 50);
