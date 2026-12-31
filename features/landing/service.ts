import type { RoomBoardProps } from "@/components/screens/room-board";
import type { Board } from "@/components/screens/whiteboard";
import type { ContractBuilderProps } from "@/components/screens/contract-builder";
import type { InvoiceEditorProps, InvoiceLineDraft, InvoiceMember } from "@/components/screens/invoice-editor";
import { agentApprovals } from "@/demo/screens/agent-approvals";
import { contractBuilder } from "@/demo/screens/contract-builder";
import { invoiceEditor } from "@/demo/screens/invoice-editor";
import { memberInbox } from "@/demo/screens/member-inbox";
import { opsDashboard } from "@/demo/screens/ops-dashboard";
import { roomBoard } from "@/demo/screens/room-board";
import { salesPipeline } from "@/demo/screens/sales-pipeline";
import { taskBoard } from "@/demo/screens/task-board";

/*
 * The landing page's demo day. Unlike the app's services this one answers at
 * once and stores nothing: a visitor's day ends with the tab. It reads only
 * the library's demo data, so removing an app module never breaks the page.
 */

const at = (hours: number, minutes = 0) => hours * 60 + minutes;
/** Monday, 28 December 2026: the one day every window shows. */
const TODAY = "2026-12-28";

export const dashboard = opsDashboard;

/** Rooms at 08:30, before the day's first meeting, so nothing later is checked in yet. */
export const rooms: Omit<RoomBoardProps, "className"> = {
  ...roomBoard,
  date: "Monday, Dec 28",
  locations: roomBoard.locations.map((l) => ({ ...l, bookings: l.bookings.map((b) => (b.start > at(8, 30) ? { ...b, checkedIn: false } : b)) })),
  now: at(8, 30),
};

export const pipeline = { ...salesPipeline, today: TODAY };

/** Who the contract and invoice are for until a deal is won. */
export const DEFAULT_CUSTOMER = { company: "Westbrook Capital Advisors", contact: "Olivia Grant, COO", location: "Atlas House", seats: 14 };
export type Customer = typeof DEFAULT_CUSTOMER;

export const PLAN = contractBuilder.plans.find((p) => p.id === "dedicated") ?? contractBuilder.plans[0];

export function contractFor(customer: Customer): Omit<ContractBuilderProps, "className"> {
  const [name = customer.contact, role = "signer"] = customer.contact.split(", ");
  return {
    ...contractBuilder,
    customer: customer.company,
    location: customer.location,
    seats: customer.seats,
    signers: [
      { name: "Noah Berger", role: `Meridian, ${customer.location}` },
      { name, role: `${customer.company}, ${role}` },
    ],
  };
}

export const ROOM_HOUR = 55;

export function invoiceFor(options: {
  customer: Customer;
  seats: number;
  plan: string;
  workspace: string;
  booking: { room: string; time: string; hours: number } | null;
}): Omit<InvoiceEditorProps, "className"> {
  const { booking, customer, seats, workspace } = options;
  const plan = contractBuilder.plans.find((p) => p.id === options.plan) ?? PLAN;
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
    plan: `${plan.name} · ${seats} seats`,
  };
  const lines: InvoiceLineDraft[] = [{ description: `${plan.name} · January`, price: plan.perSeat, quantity: seats, unit: "seat", vat: 21 }];
  if (booking) lines.push({ description: `${booking.room} · Dec 28, ${booking.time}`, price: ROOM_HOUR, quantity: booking.hours, unit: "hour", vat: 21 });
  return {
    ...invoiceEditor,
    lines,
    memberId: member.id,
    members: [member, ...invoiceEditor.members],
    seller: { ...invoiceEditor.seller, name: workspace },
    today: TODAY,
  };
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

export const tasks = { ...taskBoard, today: TODAY };
export const inbox = memberInbox;

export const board: Board = {
  id: "bd-today",
  items: [
    { h: 56, id: "t-title", kind: "text", text: "Monday, before we close", w: 320, x: 0, y: -80 },
    { h: 120, id: "t-1", kind: "note", text: "Coffee for the 14:00 tour", tone: "sand", w: 160, x: 0, y: 0 },
    { h: 120, id: "t-2", kind: "note", text: "Room 4A needs a new cable", tone: "mist", w: 160, x: 190, y: 0 },
    { h: 120, id: "t-3", kind: "note", text: "Welcome kit for the new team", tone: "lavender", w: 160, x: 380, y: 0 },
  ],
  links: [],
  name: "Today",
};

/** What waits on a person at 18:00; nothing new arrives while the visitor reads. */
export const approvals = { ...agentApprovals, incoming: [] };
