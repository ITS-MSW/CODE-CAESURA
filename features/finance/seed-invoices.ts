import type { InvoiceListActivity } from "@/components/blocks/invoice-list";
import type { InvoiceDocument, InvoiceLineDraft, InvoiceMember } from "@/components/screens/invoice-editor";
import type { Receivable } from "@/components/screens/receivables";

/**
 * The mock's first kept invoices: every open receivable as the invoice
 * that was sent for it, with lines that add up to what is owed there, the
 * invoices behind the payments that already came in, and a January draft
 * and a scheduled one, numbered next in the run. Only the
 * finance mock reads this; a real backend has its own invoices.
 */

/** Members the receivables bill whom the editor demo doesn't list, so every kept invoice has someone to open with. */
export const MORE_MEMBERS: InvoiceMember[] = [
  {
    address: ["Büyükdere Cd. No:185", "34394 Şişli, İstanbul"],
    business: true,
    contact: "Elif Aydın",
    country: "TR",
    email: "finance@bosphorus.com.tr",
    id: "m-bosphorus",
    location: "Riverside",
    name: "Bosphorus Systems",
    plan: "Private office · 12 desks",
  },
  {
    address: ["Am Sandtorkai 41", "20457 Hamburg"],
    business: true,
    contact: "Ahmet Demir",
    country: "DE",
    email: "ahmet@heritage-mfg.com",
    id: "m-heritage",
    location: "Canal Studio",
    name: "Heritage Manufacturing",
    plan: "Virtual office",
    vatNumber: "DE298417365",
  },
  {
    address: ["Grand Canal Dock 3", "Dublin 2, D02 X576"],
    business: true,
    contact: "Ciara Walsh",
    country: "IE",
    email: "billing@quantum.dev",
    id: "m-quantum",
    location: "Atlas House",
    name: "Quantum Innovations",
    plan: "Dedicated desks · 10",
    vatNumber: "IE6388047V",
  },
  {
    address: ["14 Clerkenwell Green", "London EC1R 0DP"],
    business: true,
    contact: "Hannah Clarke",
    country: "GB",
    email: "ops@lotuscommerce.com",
    id: "m-lotus",
    location: "Riverside",
    name: "Lotus Commerce",
    plan: "Hot desks · 6",
  },
  {
    address: ["24 Rue du Faubourg Saint-Antoine", "75012 Paris"],
    business: true,
    contact: "Julien Moreau",
    country: "FR",
    email: "pay@synergytech.co",
    id: "m-synergy",
    location: "Atlas House",
    name: "Synergy Tech",
    plan: "Dedicated desks · 6",
    vatNumber: "FR40303265045",
  },
];

type Line = [description: string, quantity: number, unit: string, price: number, vat: number];

/** What each open receivable's invoice billed, by its number. Each adds up, VAT included where it's charged, to the amount owed. */
const SENT_LINES: Record<string, Line[]> = {
  "MW-2201": [
    ["Private office, 4 desks · August", 1, "month", 2280, 21],
    ["Meeting room, Jul 1 to 28", 40, "hour", 27.5, 21],
    ["Day pass", 25, "day", 35, 21],
    ["Parking space, August", 1, "space", 165, 21],
  ],
  "MW-2244": [
    ["Hot desks, September", 3, "month", 290, 21],
    ["Meeting room, Aug 4 to 19", 7, "hour", 27.5, 21],
    ["Day pass", 7, "day", 35, 21],
    ["Event catering · Aug 14", 22, "guest", 18.5, 9],
    ["Printing, black and white", 856, "page", 0.12, 21],
  ],
  "MW-2306": [
    ["Dedicated desks, 6 · October to December", 3, "month", 2520, 21],
    ["Event space, half day", 4, "event", 450, 21],
    ["Event catering", 120, "guest", 18.5, 9],
    ["Boardroom, Sep 1 to 12", 24, "hour", 55, 21],
  ],
  "MW-2351": [
    ["Hot desks, September to November", 18, "month", 290, 21],
    ["Parking space, September to October", 4, "space", 165, 21],
    ["Printing, black and white", 1000, "page", 0.12, 21],
  ],
  "MW-2368": [
    ["Hot desks, November", 2, "month", 290, 21],
    ["Event space, half day · Oct 30", 1, "event", 450, 21],
    ["Event catering, product tasting", 60, "guest", 18.5, 9],
    ["Day pass", 9, "day", 35, 21],
    ["Key card deposit", 1, "card", 25, 0],
  ],
  "MW-2377": [
    ["Private office, 4 desks · October and November", 2, "month", 2280, 21],
    ["Meeting room, Sep 15 to Oct 10", 24, "hour", 27.5, 21],
    ["Day pass", 12, "day", 35, 21],
    ["Printing, black and white", 1000, "page", 0.12, 21],
  ],
  "MW-2402": [
    ["Event space, half day · Oct 28", 1, "event", 450, 21],
    ["Boardroom, Oct 6 to 30", 11, "hour", 55, 21],
    ["Key card deposit", 1, "card", 25, 0],
  ],
  "MW-2411": [["Dedicated desks, 10 · December to March", 4, "month", 4000, 21]],
  "MW-2419": [
    ["Virtual office, 2027", 12, "month", 295, 21],
    ["Mail handling, 2027", 12, "month", 25, 21],
  ],
  "MW-2428": [
    ["Private office, 12 desks · January to March", 3, "month", 12400, 21],
    ["Event space, evening · Winter party, Dec 16", 1, "event", 1880, 21],
    ["Event catering · Winter party, Dec 16", 120, "guest", 18.5, 9],
  ],
  "MW-2431": [
    ["Private office, 8 desks · January", 1, "month", 4200, 21],
    ["Parking space, January", 2, "space", 165, 21],
    ["Dedicated desk, January", 3, "desk", 420, 21],
    ["Event space, half day · Dec 2 and 4", 2, "event", 450, 21],
    ["Boardroom, Dec 1 to 5", 4, "hour", 55, 21],
    ["Event catering · Dec 2 and 4", 54, "guest", 18.5, 9],
    ["Printing, black and white", 1033, "page", 0.12, 21],
  ],
};

/**
 * Numbers the editor demo counts as issued but nothing owes: each was paid
 * by one of the payments demo's charges, on that charge's day and time, for
 * its whole amount, VAT included where it's charged.
 */
const PAID: { number: string; member: string; description: string; total: number; paid: [day: string, time: string]; issued: string }[] = [
  { description: "January membership", issued: "2026-12-17", member: "m-northwind", number: "MW-2435", paid: ["2026-12-24", "10:12"], total: 2560 },
  { description: "January membership", issued: "2026-12-15", member: "m-quantum", number: "MW-2434", paid: ["2026-12-22", "11:02"], total: 3120 },
  { description: "January membership", issued: "2026-12-14", member: "m-vistula", number: "MW-2433", paid: ["2026-12-21", "10:30"], total: 2240 },
  { description: "January membership", issued: "2026-12-13", member: "m-oakline", number: "MW-2432", paid: ["2026-12-20", "09:58"], total: 1560 },
];

const EU = new Set(["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE"]);
const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const addDays = (iso: string, days: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const TERMS = 30;
const at = (day: string, time: string) => new Date(`${day}T${time}:00`).toISOString();

/** Who pays the VAT, the way the editor works it out. */
const regimeOf = (m: InvoiceMember, home: string): InvoiceDocument["regime"] => (!m.business || m.country === home ? "domestic" : EU.has(m.country) ? "reverse" : "export");

/** The editor's totals for these lines: net per line, VAT per rate on its base, charged only at home. */
export function totalsOf(lines: InvoiceLineDraft[], charge: boolean): InvoiceDocument["totals"] {
  const net = (l: InvoiceLineDraft) => round2(l.quantity * l.price * (1 - (l.discount ?? 0) / 100));
  const subtotal = round2(lines.reduce((n, l) => n + net(l), 0));
  const discounts = round2(lines.reduce((n, l) => n + round2(l.quantity * l.price) - net(l), 0));
  const byRate = new Map<number, number>();
  for (const l of lines) byRate.set(l.vat, round2((byRate.get(l.vat) ?? 0) + net(l)));
  const rates = [...byRate.entries()].toSorted((a, b) => b[0] - a[0]).map(([rate, base]) => ({ base, rate, vat: charge ? round2((base * rate) / 100) : 0 }));
  const vat = round2(rates.reduce((n, r) => n + r.vat, 0));
  return { discounts, rates, subtotal, total: round2(subtotal + vat), vat };
}

function documentOf(member: InvoiceMember, home: string, number: string, issued: string, lines: InvoiceLineDraft[], status: InvoiceDocument["status"]): InvoiceDocument {
  const regime = regimeOf(member, home);
  return {
    currency: "EUR",
    due: addDays(issued, TERMS),
    issued,
    kind: "invoice",
    lines,
    memberId: member.id,
    number,
    payLink: true,
    regime,
    status,
    terms: TERMS,
    totals: totalsOf(lines, regime === "domestic"),
    version: 1,
    ...(member.vatNumber && { vatNumber: member.vatNumber }),
  };
}

const toLines = (lines: Line[]): InvoiceLineDraft[] => lines.map(([description, quantity, unit, price, vat]) => ({ description, price, quantity, unit, vat }));

export interface SeededInvoice {
  id: string;
  invoice: InvoiceDocument;
  updated: string;
  /** The receivable it is owed under, when that predates the kept invoice. */
  receivable?: string;
  /** YYYY-MM-DD it was paid, for one paid before finance kept receivables. */
  paidOn?: string;
  activity?: { what: InvoiceListActivity; at: string };
}

interface Seed {
  members: InvoiceMember[];
  receivables: Receivable[];
  /** The day the receivables were drawn up, YYYY-MM-DD. */
  receivablesToday: string;
  /** The editor's day, YYYY-MM-DD, when the draft and the scheduled invoice were written. */
  today: string;
  home: string;
  /** The next number in the run, for the draft and the scheduled invoice. */
  sequence: { prefix: string; next: number };
}

/** Every kept invoice the mock starts with, last changed first. */
export function seedInvoices({ members, receivables, receivablesToday, today, home, sequence }: Seed): SeededInvoice[] {
  const byName = (name: string) => members.find((m) => m.name === name);
  const byId = (id: string) => members.find((m) => m.id === id);

  // Each open invoice was sent its terms before it fell due; one that is late or was chased has been opened.
  const sent = receivables.flatMap((r) => {
    const member = byName(r.customer);
    const lines = SENT_LINES[r.number];
    if (!member || !lines) return [];
    const issued = addDays(addDays(receivablesToday, -r.late), -TERMS);
    const viewed = r.late >= 0 || Boolean(r.reminded);
    return [{ id: `inv_${r.number.toLowerCase().replace(/[^a-z0-9]/g, "")}`, invoice: documentOf(member, home, r.number, issued, toLines(lines), { kind: "sent", viewed }), receivable: r.id, updated: at(issued, "09:00") }];
  });

  const kept: SeededInvoice[] = [];
  const vistula = byId("m-vistula");
  if (vistula) {
    const lines = toLines([["Dedicated desks, January", 4, "desk", 420, 21]]);
    const usage = vistula.unbilled?.[0];
    if (usage) lines.push({ description: usage.description, price: usage.price, quantity: usage.quantity, unit: usage.unit, usageId: usage.id, vat: usage.vat });
    kept.push({ id: "inv_draft_vistula_jan", invoice: documentOf(vistula, home, `${sequence.prefix}${sequence.next}`, today, lines, { kind: "draft" }), updated: at(today, "11:20") });
  }
  const fjord = byId("m-fjord");
  if (fjord) {
    const lines = toLines([
      ["Private office, 4 desks · January", 1, "month", 2280, 21],
      ["Parking space, January", 1, "space", 165, 21],
    ]);
    const day = addDays(today, 1);
    kept.push({ id: "inv_sched_fjord_jan", invoice: documentOf(fjord, home, `${sequence.prefix}${sequence.next + 1}`, day, lines, { day, kind: "scheduled", time: "09:00" }), updated: at(today, "10:05") });
  }
  const paid = PAID.flatMap((x) => {
    const member = byId(x.member);
    if (!member) return [];
    const domestic = regimeOf(member, home) === "domestic";
    // A net price that comes back to the total once VAT is added and rounded.
    const price = domestic ? round2(x.total / 1.21) : x.total;
    const invoice = documentOf(member, home, x.number, x.issued, toLines([[x.description, 1, "month", price, 21]]), { kind: "sent", viewed: true });
    const [day, time] = x.paid;
    return [{ activity: { at: `${day}T${time}:00Z`, what: "paid" as const }, id: `inv_${x.number.toLowerCase().replace(/[^a-z0-9]/g, "")}`, invoice, paidOn: day, updated: at(day, time) }];
  });
  return [...kept, ...[...sent, ...paid].toSorted((a, b) => b.invoice.issued.localeCompare(a.invoice.issued))];
}
