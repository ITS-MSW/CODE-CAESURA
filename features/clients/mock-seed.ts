import type { ClientActivityKind, ClientPaymentMethod } from "@/components/screens/client-record";
import { type CompanyHealth, dataViewToday, memberCompanies } from "@/demo/data-view";
import { clientWizard } from "@/demo/client-wizard";
import { clientRecord } from "@/demo/screens/client-record";
import { memberDirectory } from "@/demo/screens/member-directory";
import { receivables } from "@/demo/screens/receivables";
import { hash } from "@/lib/names";
import type { ClientHealth, ClientRecordContact, ClientStatus } from "./types";

/**
 * The first clients, built the way a backend would join its tables: the
 * member companies the members area lists (same names), with the figures
 * the client demos give them, their open invoices as billing seeds them,
 * and generated details, people, history and notes. Only the mock uses
 * this file; a real backend returns the clients themselves.
 */

/** An invoice on a client's account. Late is worked out from `due` when read. */
export interface StoredInvoice {
  id: string;
  number: string;
  /** YYYY-MM-DD. */
  issued: string;
  due: string;
  amount: number;
  status: "draft" | "open" | "paid";
  reminded?: boolean;
  credited?: number;
  /** Billing keeps this invoice under the same id, so it opens there. */
  billed?: boolean;
}

export interface StoredActivity {
  id: string;
  kind: ClientActivityKind;
  text: string;
  /** ISO time. */
  at: string;
  who?: string;
}

export interface StoredNote {
  id: string;
  text: string;
  author: string;
  /** ISO time. */
  at: string;
  pinned?: boolean;
  edited?: boolean;
}

export interface StoredContact extends ClientRecordContact {
  /** ISO time the invite went out; it counts as accepted a little later. */
  invitedAt?: string;
}

export interface StoredClient {
  id: string;
  memberId?: string;
  name: string;
  logo: string;
  legalName: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  vat: string;
  location: string;
  plan: string;
  owner: string;
  /** YYYY-MM. */
  since: string;
  health: ClientHealth;
  status: ClientStatus;
  tags: string[];
  seats: { used: number; total: number };
  mrr: number;
  /** The last six months, oldest first. */
  mrrTrend: number[];
  /** YYYY-MM-DD. */
  renews: string;
  autoRenew: boolean;
  archived: boolean;
  credit: number;
  paymentMethod: ClientPaymentMethod | null;
  contacts: StoredContact[];
  /** Newest first. */
  notes: StoredNote[];
  /** Deleted notes, kept so undo puts them back as they were. */
  binned?: StoredNote[];
  /** Newest first. */
  activity: StoredActivity[];
  /** Newest first. */
  invoices: StoredInvoice[];
  /** Received per month, oldest first. */
  payments: { month: string; amount: number }[];
  dismissed: string[];
}

export const TODAY = dataViewToday;
export const LOCATIONS = clientWizard.locations.map((l) => l.name);
/** Monthly price of one seat. Virtual office is a flat address and mail plan. */
export const PRICES: Record<string, number> = { ...Object.fromEntries(clientWizard.plans.map((p) => [p.name, p.perSeat])), "Virtual office": 300 };
export const PLANS = Object.keys(PRICES);
export const STAFF = memberDirectory.staff;
export const YOU = memberDirectory.you;
export const ROLES = ["COO", "Office manager", "Finance", "Head of People", "CTO", "Member"];

const DAY = 86_400_000;
const HEALTH: Record<CompanyHealth, ClientHealth> = { "At risk": "at-risk", Steady: "healthy", Thriving: "healthy", Watch: "watch" };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

interface Place {
  country: string;
  suffix: string;
  tld: string;
  streets: string[];
  phone: (rand: () => number) => string;
  first: string[];
  last: string[];
  rooms: string[];
}

const digits = (rand: () => number, n: number) => Array.from({ length: n }, () => Math.floor(rand() * 10)).join("");
const PLACES: Record<string, Place> = {
  "Atlas House": {
    country: "Casablanca",
    first: ["Youssef", "Amina", "Leila", "Omar", "Rachid", "Nadia", "Hamza", "Zineb", "Mehdi", "Imane"],
    last: ["Alami", "Benali", "Haddad", "Tazi", "El Fassi", "Berrada", "Chraibi", "Lahlou", "Bennani", "Sqalli"],
    phone: (r) => `+212 522 ${digits(r, 2)} ${digits(r, 2)} ${digits(r, 2)}`,
    rooms: ["the Medina room", "the roof terrace", "the Anfa boardroom", "the quiet room"],
    streets: ["Boulevard d'Anfa", "Rue Ibnou Majid", "Avenue Hassan II", "Boulevard Zerktouni", "Rue Al Massira"],
    suffix: "SARL",
    tld: "ma",
  },
  "Canal Studio": {
    country: "Amsterdam",
    first: ["Sanne", "Daan", "Femke", "Joris", "Lotte", "Pieter", "Noor", "Bram", "Eva", "Thijs"],
    last: ["de Vries", "Jansen", "Bakker", "Visser", "Smit", "Mulder", "de Boer", "Dekker", "Meijer", "Bos"],
    phone: (r) => `+31 20 ${digits(r, 3)} ${digits(r, 4)}`,
    rooms: ["the Keizer room", "the canal deck", "the long table", "the print studio"],
    streets: ["Keizersgracht", "Prinsengracht", "Herengracht", "Westerstraat", "Brouwersgracht"],
    suffix: "B.V.",
    tld: "nl",
  },
  Riverside: {
    country: "Lisbon",
    first: ["Teresa", "Tiago", "Mariana", "João", "Beatriz", "Rui", "Catarina", "Miguel", "Sofia", "Duarte"],
    last: ["Silva", "Santos", "Ferreira", "Costa", "Oliveira", "Martins", "Sousa", "Rodrigues", "Pereira", "Almeida"],
    phone: (r) => `+351 21 ${digits(r, 3)} ${digits(r, 4)}`,
    rooms: ["the Tejo room", "the river terrace", "the Alfama boardroom", "the phone booths"],
    streets: ["Avenida da Liberdade", "Rua do Alecrim", "Rua da Prata", "Avenida 24 de Julho", "Rua Augusta"],
    suffix: "Lda",
    tld: "pt",
  },
};

function seeded(seed: number) {
  let t = seed;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const pick = <T>(rand: () => number, list: readonly T[]): T => list[Math.floor(rand() * list.length)] as T;
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => iso(ms(d) + n * DAY);
/** A time on a day, as an ISO string. */
const at = (day: string, hour: number, minute = 0) => `${day}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00.000Z`;
const euro = (n: number) => new Intl.NumberFormat("en-IE", { currency: "EUR", maximumFractionDigits: 0, style: "currency" }).format(n);
const slug = (name: string) => name.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "").slice(0, 24) || "client";
const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "");
const ROLE_MAILBOXES = new Set(["ap", "accounts", "billing", "finance", "ops", "pay", "hello"]);
/** "Dec 20" as a date in 2026, or `fallback` when it doesn't read as one. */
const dayOf = (text: string, fallback = TODAY) => {
  const [mon, day] = text.trim().split(/\s+/);
  const m = MONTHS.indexOf(mon ?? "");
  const d = Number(day);
  return m < 0 || !d ? fallback : iso(Date.UTC(2026, m, d));
};

/** Rough VAT numbers in each country's shape, so the record's details look real. */
function vatFor(location: string, rand: () => number) {
  if (location === "Riverside") return `PT${digits(rand, 9)}`;
  if (location === "Canal Studio") return `NL${digits(rand, 9)}B01`;
  return `00${digits(rand, 13)}`;
}

function contactsFor(name: string, location: string, domain: string, billingEmail: string | undefined, rand: () => number, size: number): StoredContact[] {
  const place = PLACES[location] ?? (PLACES["Atlas House"] as Place);
  const count = Math.max(1, Math.min(5, 1 + Math.round(size / 8) + Math.floor(rand() * 2)));
  const roles = ["COO", "Office manager", "Finance", "Head of People", "CTO"];
  const firsts = new Set<string>();
  const out: StoredContact[] = [];
  const local = billingEmail?.split("@")[0] ?? "";
  const mailbox = billingEmail && ROLE_MAILBOXES.has(local) ? billingEmail : undefined;
  const lasts = new Set<string>();
  const add = (first: string, role: string, email?: string) => {
    firsts.add(first);
    let last = pick(rand, place.last);
    for (let i = 0; lasts.has(last) && i < 6; i++) last = pick(rand, place.last);
    lasts.add(last);
    const full = `${first} ${last}`;
    out.push({ email: email ?? `${plain(first)}@${domain}`, id: `p-${hash(`${name}:${full}`).toString(36)}`, name: full, role });
  };
  // A receivables address that is a person's becomes their finance contact.
  if (billingEmail && !mailbox) add(local.charAt(0).toUpperCase() + local.slice(1), "Finance", billingEmail);
  for (let tries = 0; out.length < count && tries < 40; tries++) {
    const first = pick(rand, place.first);
    if (firsts.has(first)) continue;
    const role = roles.find((r) => !out.some((c) => c.role === r)) ?? "Member";
    // A shared billing mailbox belongs to whoever does finance there.
    add(first, role, role === "Finance" ? mailbox : undefined);
  }
  // The main contact signs and is billed; the first person who isn't finance, or the first one.
  const main = out.findIndex((c) => c.role !== "Finance");
  return out.map((c, i) => ({ ...c, main: i === (main < 0 ? 0 : main) }));
}

const NOTE_LINES: { when: (c: { tags: string[]; status: ClientStatus; health: ClientHealth }) => boolean; text: string }[] = [
  { text: "Pays late most months. Finance prefers a call before a written reminder.", when: (c) => c.tags.includes("Late payer") },
  { text: "Gave notice. Exit walk-through booked for their last week; ask what would have kept them.", when: (c) => c.status === "Ending" },
  { text: "Paused while the team works remotely for a quarter. Check back in February.", when: (c) => c.status === "Paused" },
  { text: "Hiring this spring. Offer the next room up before the renewal talk.", when: (c) => c.tags.includes("Growing") },
  { text: "Owner meets their COO every quarter. Next one is in the new year.", when: (c) => c.tags.includes("Key account") },
  { text: "Badges handed out and the welcome tour is done. First invoice goes out next month.", when: (c) => c.status === "Onboarding" },
  { text: "Renewal coming up. They asked for the 2027 price sheet.", when: (c) => c.status === "Renewing" },
  { text: "Desk use dropped since November. Book a check-in before it turns into notice.", when: (c) => c.health === "at-risk" && c.status === "Active" },
];

/** Every client on fresh data, newest activity first. */
export function seedClients(): StoredClient[] {
  const members = new Map(memberDirectory.members.map((m) => [m.name, m]));
  return memberCompanies.filter((c) => members.has(c.name)).map((company, index) => {
    const member = members.get(company.name);
    const rand = seeded(hash(`client:${company.name}`));
    const place = PLACES[company.location] ?? (PLACES["Atlas House"] as Place);
    const open = receivables.invoices.filter((r) => r.customer === company.name);
    const billingEmail = open[0]?.contact;
    const domain = billingEmail?.split("@")[1] ?? `${slug(company.name)}.${place.tld}`;
    const isDemo = company.name === clientRecord.name;
    const since = member?.since ?? "2025-01";
    const health = HEALTH[company.health];
    const growing = company.tags.includes("Growing");

    // Six months of revenue ending today, rising for growing companies.
    const mrrTrend = Array.from({ length: 6 }, (_, i) => {
      const back = 5 - i;
      const factor = growing ? 1 - back * 0.06 : back >= 4 && rand() < 0.4 ? 0.9 : 1;
      return Math.round((company.mrr * factor) / 10) * 10;
    });

    // Open invoices are the ones billing seeds from receivables, under the same ids: due `late` days before its today, sent 30 days earlier.
    const invoices: StoredInvoice[] = open.map((r) => {
      const due = addDays(receivables.today, -r.late);
      return { amount: r.amount, billed: true, due, id: r.id, issued: addDays(due, -30), number: r.number, status: "open" as const, ...(r.reminded && { reminded: true }) };
    });
    // Before them, months already paid, back to when they joined, on numbers billing never used.
    if (company.mrr > 0) {
      for (let back = 0; back < 6; back++) {
        const month = new Date(Date.UTC(2026, 11 - back, 1));
        const issued = iso(month.getTime());
        if (issued.slice(0, 7) < since) break;
        if (issued > TODAY || invoices.some((i) => i.issued.slice(0, 7) === issued.slice(0, 7))) continue;
        invoices.push({ amount: mrrTrend[5 - back] ?? company.mrr, due: addDays(issued, 14), id: `h-${company.id}-${back}`, issued, number: `MW-${2190 - back * 20 - index}`, status: "paid" });
      }
    }
    invoices.sort((a, b) => b.issued.localeCompare(a.issued));

    // Money in per month this year, from the paid invoices and the trend before them.
    const payments = MONTHS.map((month, m) => {
      const key = `2026-${String(m + 1).padStart(2, "0")}`;
      if (key < since) return { amount: 0, month };
      const paid = invoices.filter((i) => i.status === "paid" && i.issued.startsWith(key)).reduce((n, i) => n + i.amount, 0);
      if (paid || m >= 6) return { amount: paid, month };
      return { amount: Math.round((company.mrr * (growing ? 0.8 + m * 0.03 : 0.95)) / 10) * 10, month };
    });

    const contacts = isDemo ? clientRecord.contacts.map((c) => ({ ...c })) : contactsFor(company.name, company.location, domain, billingEmail, rand, company.paid);
    const main = contacts.find((c) => c.main) ?? contacts[0];

    // History: what billing did on each invoice, a few bookings and emails, and the notes.
    const activity: StoredActivity[] = [];
    const finance = "Inès Laurent";
    for (const inv of invoices) {
      activity.push({ at: at(inv.issued, 9), id: `a-${inv.id}-sent`, kind: "invoice", text: `${inv.number} for ${euro(inv.amount)} sent`, who: finance });
      if (inv.status === "paid") activity.push({ at: at(addDays(inv.due, -2), 8, 4), id: `a-${inv.id}-paid`, kind: "invoice", text: `${inv.number} for ${euro(inv.amount)} paid` });
      else if (inv.due < TODAY) activity.push({ at: at(addDays(inv.due, 1), 0), id: `a-${inv.id}-late`, kind: "invoice", text: `${inv.number} went past due` });
    }
    for (const r of open.filter((x) => x.reminded)) {
      activity.push({ at: at(dayOf(r.reminded ?? "", receivables.today), 10), id: `a-${r.id}-rem`, kind: "email", text: `Reminder for ${r.number} sent to ${r.contact}`, who: finance });
    }
    if (isDemo) {
      // The demo's own bookings and emails, on its dates; its invoice lines are told by the invoices above.
      for (const a of clientRecord.activity.filter((x) => x.kind !== "invoice" && !x.text.includes("INV-"))) {
        const day = a.day === "Today" ? TODAY : a.day === "Yesterday" ? addDays(TODAY, -1) : dayOf(a.day);
        const [h, m] = (a.time ?? "12:00").split(":").map(Number);
        activity.push({ at: at(day, h ?? 12, m ?? 0), id: `a-demo-${a.id}`, kind: a.kind, text: a.text, ...(a.who && { who: a.who }) });
      }
    } else if (company.seats > 0) {
      const people = contacts.map((c) => c.name);
      const n = 1 + Math.floor(rand() * 3);
      for (let i = 0; i < n; i++) {
        const day = addDays(TODAY, -(2 + Math.floor(rand() * 50)));
        activity.push({ at: at(day, 9 + Math.floor(rand() * 8), Math.floor(rand() * 4) * 15), id: `a-${company.id}-bk${i}`, kind: "booking", text: `Booked ${pick(rand, place.rooms)} for ${2 + Math.floor(rand() * Math.max(2, Math.min(company.seats, 12)))}`, who: pick(rand, people) });
      }
      if (company.status === "Renewing") activity.push({ at: at(addDays(TODAY, -6), 16, 20), id: `a-${company.id}-price`, kind: "email", text: "Sent the 2027 price sheet", who: company.owner });
      if (company.status === "Ending" && main) activity.push({ at: at(addDays(TODAY, -24), 11, 5), id: `a-${company.id}-notice`, kind: "email", text: `${main.name} gave notice to leave`, who: main.name });
    }

    const notes: StoredNote[] = isDemo
      ? clientRecord.notes?.map((n, i) => ({ at: at(n.when === "Yesterday" ? addDays(TODAY, -1) : dayOf(n.when), 11 - i, 30), author: n.author, id: `n-demo-${n.id}`, text: n.text, ...(n.pinned && { pinned: true }), ...(n.edited && { edited: true }) })) ?? []
      : NOTE_LINES.filter((line) => line.when({ health, status: company.status, tags: company.tags }))
          .slice(0, 2)
          .map((line, i) => ({ at: at(addDays(TODAY, -(3 + i * 9 + Math.floor(rand() * 6))), 14, 10), author: i === 0 ? company.owner : pick(rand, STAFF), id: `n-${company.id}-${i}`, text: line.text, ...(i === 0 && company.tags.includes("Late payer") && { pinned: true }) }));
    for (const n of notes) activity.push({ at: n.at, id: `a-${n.id}`, kind: "note", text: n.text, who: n.author });
    activity.sort((a, b) => b.at.localeCompare(a.at));

    const late = company.tags.includes("Late payer");
    const paymentMethod: ClientPaymentMethod | null = isDemo
      ? (clientRecord.paymentMethod ?? null)
      : company.mrr === 0
        ? null
        : { brand: pick(rand, ["Visa", "Mastercard", "Amex"]), expires: late ? "12/26" : `0${1 + Math.floor(rand() * 9)}/2${8 + Math.floor(rand() * 2)}`, last4: digits(rand, 4), ...(late && { expiring: true }) };

    const details = isDemo
      ? clientRecord.details
      : {
          address: `${1 + Math.floor(rand() * 180)} ${pick(rand, place.streets)}, ${place.country}`,
          email: `hello@${domain}`,
          legalName: `${company.name} ${place.suffix}`,
          phone: place.phone(rand),
          vat: vatFor(company.location, rand),
          website: domain,
        };

    return {
      activity,
      address: details.address,
      archived: false,
      autoRenew: company.status === "Active" && company.health !== "At risk" && rand() < 0.6,
      contacts,
      credit: isDemo ? (clientRecord.credit ?? 0) : company.name === "Lotus Commerce" ? 400 : 0,
      dismissed: [],
      email: details.email,
      health,
      id: company.id,
      invoices,
      legalName: details.legalName,
      location: company.location,
      logo: company.name,
      memberId: member?.id,
      mrr: company.mrr,
      mrrTrend,
      name: company.name,
      notes: notes.toSorted((a, b) => b.at.localeCompare(a.at)),
      owner: company.owner,
      paymentMethod,
      payments,
      phone: details.phone,
      plan: company.plan,
      renews: company.renews,
      seats: { total: company.paid, used: company.seats },
      since,
      status: company.status,
      tags: company.tags,
      vat: details.vat,
      website: details.website,
    } satisfies StoredClient;
  });
}

/** What the wizard offers: the demo's buildings and plans, and the team. */
export const WIZARD = { ...clientWizard, owners: STAFF, plans: PLANS.map((name) => ({ name, perSeat: PRICES[name] ?? 0 })), today: TODAY };
