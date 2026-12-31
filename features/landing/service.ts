import type { InvoiceEditorProps, InvoiceLineDraft, InvoiceMember } from "@/components/screens/invoice-editor";
import type { RoomBoardProps } from "@/components/screens/room-board";
import { invoiceEditor } from "@/demo/screens/invoice-editor";
import { opsDashboard } from "@/demo/screens/ops-dashboard";
import { roomBoard } from "@/demo/screens/room-board";
import { salesPipeline } from "@/demo/screens/sales-pipeline";

/*
 * The landing page's demo data: one client, followed through a booking, a
 * deal and an invoice. It reads only the library's demo data, so removing an
 * app module never breaks the page.
 */

const at = (hours: number, minutes = 0) => hours * 60 + minutes;
/** Monday, 28 December 2026: the one day every screen shows. */
const TODAY = "2026-12-28";

export const WORKSPACE = "Meridian Works";

export const CLIENT = { company: "Westbrook Capital Advisors", contact: "Olivia Grant, COO", location: "Atlas House", seats: 14 };
export type Customer = typeof CLIENT;

export const dashboard = opsDashboard;

/** The client's tour, already on the board when it first shows. */
const TOUR = { checkedIn: true, end: at(9, 45), id: "tour", people: 3, room: "2b", start: at(8, 30), title: "Tour", who: CLIENT.company };

export const rooms: Omit<RoomBoardProps, "className"> = {
  ...roomBoard,
  date: "Monday, Dec 28",
  locations: roomBoard.locations.map((l, i) => {
    const later = l.bookings.map((b) => (b.start > at(8, 30) ? { ...b, checkedIn: false } : b));
    return { ...l, bookings: i === 0 ? [TOUR, ...later] : later };
  }),
  now: at(8, 30),
};

export const pipeline = { ...salesPipeline, today: TODAY };

/** The client's deal on the board. */
export const CLIENT_DEAL = pipeline.deals.find((d) => d.company === CLIENT.company)?.id ?? "";

/** A private office, the plan the deal's monthly figure comes from. */
const PLAN = { name: "Private office", perSeat: 400 };
const ROOM_HOUR = 55;

export function invoiceFor(customer: Customer, booking: { room: string; time: string; hours: number } | null): Omit<InvoiceEditorProps, "className"> {
  const slug = customer.company.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const member: InvoiceMember = {
    address: [customer.location, "Amsterdam"],
    business: true,
    contact: customer.contact.split(",")[0],
    country: "NL",
    email: `accounts@${slug || "member"}.example`,
    id: "m-landing",
    location: customer.location,
    name: customer.company,
    plan: `${PLAN.name} · ${customer.seats} seats`,
  };
  const lines: InvoiceLineDraft[] = [{ description: `${PLAN.name} · January`, price: PLAN.perSeat, quantity: customer.seats, unit: "seat", vat: 21 }];
  if (booking) lines.push({ description: `${booking.room} · Dec 28, ${booking.time}`, price: ROOM_HOUR, quantity: booking.hours, unit: "hour", vat: 21 });
  return { ...invoiceEditor, lines, memberId: member.id, members: [member, ...invoiceEditor.members], today: TODAY };
}

/** Invoiced per month, in euros, before today's invoice. */
export const REVENUE = [
  { amount: 38_400, month: "Aug" },
  { amount: 41_150, month: "Sep" },
  { amount: 40_300, month: "Oct" },
  { amount: 44_900, month: "Nov" },
  { amount: 47_200, month: "Dec" },
  { amount: 21_600, month: "Jan" },
];
