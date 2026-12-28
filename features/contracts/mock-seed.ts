import { addDays, addMonths, daysBetween } from "@ui-sdk/react/date";
import type { ContractActivityKind, ContractAmendment, ContractBilling, ContractContact, ContractEndReason, ContractLineItem, ContractSigner } from "@/components/screens/contract-record";
import type { PriceListProduct } from "@/components/screens/price-list";
import type { QuoteComposerDraft, QuoteLine } from "@/components/screens/quote-composer";
import { dataViewToday } from "@/demo/data-view";
import { team } from "@/demo/team";
import { hash } from "@/lib/names";
import type { LeadQuoteSeed } from "./lead-quote-seed";
import type { QuoteLead } from "./lead-seam";
import type { ClientOption } from "./types";

/**
 * The first quotes and contracts, built the way a backend would join its
 * tables: one contract a client works under now (from its plan, seats,
 * MRR and renewal), the term before it for some, and quotes over the last
 * weeks for the same companies, priced from the price list. Only the mock
 * uses this file.
 */

export const TODAY = dataViewToday;
/** Below this margin a quote waits for a manager. */
export const FLOOR = 0.35;
/** The composer opens every option at this discount. */
export const QUOTE_DISCOUNT = 0.08;
export const VALID_DAYS = 14;
/** Who approves deep discounts: finance's lead. */
export const APPROVER = team.find((p) => p.role.startsWith("Finance"))?.name ?? team[0]?.name ?? "";
export const COMPANY = "Meridian Works";
export const staffEmail = (name: string) => team.find((p) => p.name === name)?.email ?? `${name.split(" ")[0]?.toLowerCase()}@meridian.works`;
export const staffRole = (name: string) => team.find((p) => p.name === name)?.role ?? "Meridian Works";

export interface StoredActivity {
  id: string;
  kind: ContractActivityKind;
  text: string;
  /** ISO time. */
  at: string;
  who?: string;
}

/** A line on a quote: a product from the price list and how many. */
export interface StoredQuoteLine {
  id: string;
  quantity: number;
  /** For a plan the price list doesn't sell: its name and price a seat when the quote was written. */
  name?: string;
  price?: number;
}

export interface StoredQuote {
  id: string;
  number: string;
  clientId: string | null;
  customer: string;
  logo: string;
  contact: string;
  location: string;
  owner: string;
  leadId?: string;
  lines: StoredQuoteLine[];
  /** Kept as sent; the expired status is worked out from it. */
  status: "draft" | "sent" | "viewed" | "accepted" | "declined";
  validDays: number;
  version: number;
  /** YYYY-MM-DD. */
  created: string;
  sent?: string;
  /** ISO time the mock's contact opens a sent quote. */
  viewAt?: string;
  decided?: string;
  contractId?: string;
  /** The composer's draft (options, prices, discount, billing, validity, note) once it has been edited. */
  draft?: QuoteComposerDraft;
  /** What the draft comes to, as the composer works it out. */
  figures?: QuoteFigures;
  /** Edits made after it went out, waiting for its next version. */
  edits?: { draft: QuoteComposerDraft; figures: QuoteFigures };
  /** A draft under the margin floor, waiting for the approver or approved. */
  approval?: "asked" | "approved";
}

/** The recommended option a month after discounts, and the lowest margin of all options (0 to 1). */
export interface QuoteFigures {
  monthly: number;
  margin: number;
}

/** A signer with when the mock has them open and sign. */
export interface StoredSigner extends ContractSigner {
  viewAt?: string;
  signAt?: string;
}

export interface StoredContract {
  id: string;
  number: string;
  name: string;
  clientId: string;
  client: string;
  logo: string;
  location: string;
  leadId?: string;
  lead?: string;
  quoteId?: string;
  /** Kept plainly; expiring and ended are worked out from the dates. */
  status: "draft" | "awaiting" | "active" | "ended";
  plan: string;
  billing: ContractBilling;
  start: string;
  renews: string;
  termMonths: number;
  noticeDays: number;
  endsOn: string | null;
  endReason: ContractEndReason | null;
  autoRenew: boolean;
  owner: string;
  signer: ContractContact;
  contacts: ContractContact[];
  items: ContractLineItem[];
  pending: ContractAmendment[];
  /** Amendments applied at once, with the lines before them, so an undo can put them back. */
  applied: { id: string; items: ContractLineItem[] }[];
  signers: StoredSigner[];
  /** Newest first. */
  activity: StoredActivity[];
  /** Invoice ids already reminded from here. */
  reminded: string[];
  /** What the builder agreed beyond the lines. */
  clauses?: { freeMonth: boolean; priceRise: "3" | "locked"; breakClause: boolean };
}

/** The client a seed is built from: what the clients list knows, and its people. */
export interface SeedClient extends ClientOption {
  owner: string;
  status: string;
  renews: string;
  autoRenew: boolean;
  /** YYYY-MM it joined. */
  since: string;
  contacts: ContractContact[];
}

const UNITS: Record<string, string> = { "a-credits": "pack", "a-locker": "locker", "a-mail": "mailbox", "a-parking": "space", "p-virtual": "address" };
/** What one unit costs Meridian, as a share of its price. */
const COST = { addon: 0.4, plan: 0.58 } as const;

/** A product's price at a location: its own price there when it has one. */
export const priceAt = (p: PriceListProduct, location: string) => p.overrides?.[location] ?? p.price;

/** What can go on a quote or a contract: plans and add-ons billed monthly, on sale at that location. */
export function sellable(products: readonly PriceListProduct[], location: string) {
  return products.filter((p) => !p.archived && p.cycle === "monthly" && (p.kind === "plan" || p.kind === "addon") && (!location || p.locations.includes(location)));
}

const unitOf = (p: PriceListProduct) => UNITS[p.id] ?? (p.unit === "seat-month" ? "seat" : p.unit === "month" ? "month" : "item");

/** A quote's catalog line for a product. */
export function quoteLineOf(p: PriceListProduct, location: string, quantity: number): QuoteLine {
  const price = priceAt(p, location);
  const kind = p.kind === "plan" ? "plan" : "addon";
  return { cost: Math.round(price * COST[kind]), id: p.id, name: p.name, price, quantity, unit: unitOf(p), ...(kind === "addon" && { optional: true }) };
}

/** A plan the price list doesn't sell, like Enterprise suite, priced from what the client pays a seat. */
export function planLineOf(name: string, perSeat: number, quantity: number): QuoteLine {
  return { cost: Math.round(perSeat * COST.plan), id: planId(name), name, price: Math.round(perSeat), quantity, unit: "seat" };
}
export const planId = (name: string) => `plan-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

/** A small, stable random from a word, so the seed is the same each time. */
function random(seed: string) {
  let s = hash(seed) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const at = (day: string, hour: number, minute = 0) => `${day}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00.000Z`;
const shown = new Intl.DateTimeFormat("en-US", { day: "numeric", hour: "2-digit", hour12: false, minute: "2-digit", month: "short", timeZone: "UTC" });
/** A signing time as the signers list shows it: "Feb 19, 10:12". */
export const signedAt = (iso: string) => shown.format(new Date(iso));

/** Add-ons a client's contract carries, picked and sized steadily from its name. */
function addonsFor(client: SeedClient, products: readonly PriceListProduct[]): ContractLineItem[] {
  if (client.plan === "Virtual office") return [];
  const rand = random(`${client.id}:addons`);
  const pool = sellable(products, client.location).filter((p) => p.kind === "addon");
  const out: ContractLineItem[] = [];
  for (const p of pool) {
    if (rand() < 0.45) continue;
    const qty = p.id === "a-locker" ? Math.max(1, Math.round(client.seats / 3)) : p.id === "a-parking" ? 1 + Math.floor(rand() * 3) : p.id === "a-credits" ? 1 + Math.floor(rand() * 2) : 1;
    const list = priceAt(p, client.location);
    out.push({ id: `l-${p.id}`, kind: "addon", list, name: p.name, price: list, qty, unit: unitOf(p) });
  }
  return out.slice(0, 3);
}

/** The plan line: what the client pays a seat, with the list price beside it. */
function planItem(client: SeedClient, products: readonly PriceListProduct[], addons: ContractLineItem[]): ContractLineItem {
  const product = products.find((p) => p.kind === "plan" && p.name === client.plan);
  const list = product ? priceAt(product, client.location) : undefined;
  const seats = Math.max(1, client.seats);
  const extras = addons.reduce((n, a) => n + a.qty * a.price, 0);
  const paid = client.mrr > extras ? (client.mrr - extras) / seats : (list ?? 300) * (1 - QUOTE_DISCOUNT);
  return { id: "l-plan", kind: "plan", name: client.plan, price: Math.round(paid), qty: seats, unit: client.plan === "Virtual office" ? "address" : "seat", ...(list && { list }) };
}

const billingOf = (client: SeedClient, rand: () => number): ContractBilling =>
  client.plan === "Virtual office" ? "yearly" : client.plan === "Enterprise suite" ? "quarterly" : client.plan === "Private office" && rand() < 0.6 ? "quarterly" : "monthly";
const termOf = (client: SeedClient) => (client.plan === "Enterprise suite" ? 36 : client.seats >= 20 ? 24 : 12);
const REASONS: ContractEndReason[] = ["moving", "downsizing", "price", "other"];

function signersFor(client: SeedClient, owner: string, signedOn: string | null, rand: () => number): StoredSigner[] {
  const main = client.contacts[0];
  const us: StoredSigner = { email: staffEmail(owner), id: "s-us", name: owner, role: staffRole(owner), side: "us", status: signedOn ? "signed" : "waiting" };
  if (signedOn) us.at = signedAt(at(addDays(signedOn, -1), 10, Math.floor(rand() * 50)));
  if (!main) return [us];
  const them: StoredSigner = { email: main.email, id: "s-client", name: main.name, role: client.contacts.length > 1 ? "Signs for the company" : "Founder", side: "client", status: signedOn ? "signed" : "waiting" };
  if (signedOn) them.at = signedAt(at(signedOn, 16 + Math.floor(rand() * 3), Math.floor(rand() * 59)));
  return [us, them];
}

function signingLog(c: Pick<StoredContract, "id" | "client" | "signers">, day: string): StoredActivity[] {
  return c.signers
    .filter((s) => s.status === "signed")
    .map((s, i) => ({ at: at(i === 0 ? addDays(day, -1) : day, i === 0 ? 10 : 17, 12 + i * 9), id: `a-${c.id}-sig-${s.id}`, kind: "signature" as const, text: s.side === "us" ? `Signed by ${s.name} for ${COMPANY}` : `Signed by ${s.name}` }))
    .toReversed();
}

const longDay = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { day: "numeric", month: "short", timeZone: "UTC", year: "numeric" });
/** End reasons as the record words them. */
export const END_REASON: Record<ContractEndReason, string> = { downsizing: "Downsizing", moving: "Moving out", other: "Other", price: "Price" };
const name = (plan: string, location: string) => `${plan}, ${location}`;

/** One contract for every client as it stands now, and the term before for clients who have been with us longer. */
export function seedContracts(clients: readonly SeedClient[], products: readonly PriceListProduct[], nowIso: string): StoredContract[] {
  const out: Omit<StoredContract, "id" | "number">[] = [];
  for (const client of clients) {
    const rand = random(client.id);
    const addons = addonsFor(client, products);
    const plan = planItem(client, products, addons);
    const items = [plan, ...addons];
    const term = termOf(client);
    const onboarding = client.status === "Onboarding";
    const start = onboarding ? addMonths(TODAY.slice(0, 8).concat("01"), 1) : addMonths(client.renews, -term);
    const renews = onboarding ? addMonths(start, term) : client.renews;
    const status: StoredContract["status"] = onboarding ? (client.mrr === 0 || client.plan === "Virtual office" ? (client.seats > 1 ? "awaiting" : "draft") : "awaiting") : "active";
    const signedOn = status === "active" ? addDays(start, -4) : null;
    const signers = signersFor(client, client.owner, signedOn, rand);
    const ending = client.status === "Ending";
    const base = {
      autoRenew: ending || client.status === "Renewing" ? false : client.autoRenew,
      billing: billingOf(client, rand),
      client: client.name,
      clientId: client.id,
      contacts: client.contacts,
      endReason: ending ? (REASONS[Math.floor(rand() * REASONS.length)] ?? "other") : null,
      endsOn: ending ? client.renews : null,
      items,
      location: client.location,
      logo: client.logo,
      name: name(client.plan, client.location),
      noticeDays: client.plan === "Enterprise suite" ? 90 : client.seats >= 10 ? 60 : 30,
      owner: client.owner,
      pending: [] as ContractAmendment[],
      plan: client.plan,
      renews,
      signer: client.contacts[0] ?? { email: "", name: client.name },
      signers,
      start,
      status,
      termMonths: term,
    };
    // Onboarding ones are out for signature: one has opened it and signs a few minutes in, the other waits for a nudge.
    if (status === "awaiting") {
      const quick = rand() < 0.5 || clients.filter((c) => c.status === "Onboarding").indexOf(client) === 0;
      base.signers = signers.map((s) =>
        s.side === "us"
          ? { ...s, at: signedAt(at(addDays(TODAY, -3), 11, 4)), status: "signed" as const }
          : quick
            ? { ...s, at: signedAt(at(addDays(TODAY, -1), 9, 40)), signAt: new Date(Date.parse(nowIso) + 4 * 60_000).toISOString(), status: "viewed" as const }
            : { ...s, status: "sent" as const },
      );
    }
    const activity: StoredActivity[] = [];
    if (status === "awaiting") {
      activity.push({ at: at(addDays(TODAY, -3), 10, 55), id: `a-${client.id}-sent`, kind: "signature", text: `Sent for signature to ${base.signers.length} signer${base.signers.length === 1 ? "" : "s"}`, who: client.owner });
      for (const s of base.signers.filter((x) => x.status === "signed")) activity.unshift({ at: at(addDays(TODAY, -3), 11, 4), id: `a-${client.id}-sig-${s.id}`, kind: "signature", text: `Signed by ${s.name} for ${COMPANY}` });
    }
    if (signedOn) activity.push(...signingLog({ client: client.name, id: client.id, signers }, signedOn));
    if (status === "active" && client.seats > 6 && rand() < 0.5) {
      const day = addDays(start, 60 + Math.floor(rand() * 120));
      if (day < TODAY) activity.unshift({ at: at(day, 11, 42), id: `a-${client.id}-seats`, kind: "change", text: `Seats ${client.seats - 2} → ${client.seats}`, who: client.owner });
    }
    if (ending) activity.unshift({ at: at(addDays(TODAY, -24), 11, 5), id: `a-${client.id}-end`, kind: "change", text: `Ends ${longDay(client.renews)} · ${END_REASON[base.endReason ?? "other"]}`, who: client.owner });
    // A growing client has more lockers coming next period.
    if (status === "active" && client.status === "Active" && client.seats >= 20 && addons.length) {
      const next = addMonths(TODAY.slice(0, 8).concat("01"), 1);
      const grow = addons.find((a) => a.id === "l-a-locker") ?? addons[0];
      const more = items.map((i) => (i.id === grow?.id ? { ...i, qty: i.qty + 2 } : i));
      base.pending = [{ effective: next, id: `am-${client.id}`, items: more }];
      if (grow) activity.unshift({ at: at(addDays(TODAY, -5), 15, 20), id: `a-${client.id}-am`, kind: "change", text: `Amendment from ${longDay(next)}: ${grow.name} ${grow.qty} → ${grow.qty + 2}`, who: client.owner });
    }
    out.push({ ...base, activity: activity.toSorted((a, b) => b.at.localeCompare(a.at)), applied: [], reminded: [] });

    // The term before this one, for clients who joined well before it.
    if (!onboarding && client.since < start.slice(0, 7) && daysBetween(`${client.since}-01`, start) > 300 && rand() < 0.5) {
      const prevTerm = 12;
      const prevStart = addMonths(start, -prevTerm);
      const smaller = Math.max(1, client.seats - 2 - Math.floor(rand() * 3));
      const prevPlan = { ...plan, price: Math.round(plan.price * 0.95), qty: smaller };
      const prevSigners = signersFor(client, client.owner, addDays(prevStart, -3), rand);
      out.push({
        ...base,
        activity: [{ at: at(addDays(start, -1), 23, 59), id: `a-${client.id}-prev-end`, kind: "change", text: `Ended, ${client.name} moved to a new contract` }, ...signingLog({ client: client.name, id: `${client.id}-prev`, signers: prevSigners }, addDays(prevStart, -3))],
        applied: [],
        autoRenew: false,
        endReason: "other",
        endsOn: addDays(start, -1),
        items: [prevPlan],
        name: name(client.plan === "Private office" ? "Dedicated desk" : client.plan, client.location),
        pending: [],
        plan: client.plan === "Private office" ? "Dedicated desk" : client.plan,
        reminded: [],
        renews: start,
        signers: prevSigners,
        start: prevStart,
        status: "ended",
        termMonths: prevTerm,
      });
    }
  }
  // Numbered in the order they started, the way they were signed.
  return out
    .toSorted((a, b) => a.start.localeCompare(b.start) || a.client.localeCompare(b.client))
    .map((c, i) => ({ ...c, id: `ct-${2018 + i}`, number: `CT-${2018 + i}` }));
}

type QuoteSeedStatus = StoredQuote["status"] | "expired";
/** Statuses in turn, and how many days ago each was written. */
const QUOTE_PLAN: [QuoteSeedStatus, number][] = [
  ["accepted", 38],
  ["viewed", 6],
  ["sent", 3],
  ["draft", 1],
  ["declined", 29],
  ["accepted", 52],
  ["expired", 48],
  ["viewed", 9],
  ["sent", 2],
  ["accepted", 21],
  ["draft", 4],
  ["declined", 41],
  ["accepted", 66],
  ["expired", 57],
  ["viewed", 11],
  ["sent", 5],
  ["draft", 2],
  ["accepted", 17],
  ["declined", 35],
  ["viewed", 7],
  ["expired", 62],
  ["sent", 8],
  ["draft", 6],
  ["accepted", 12],
];

/** Quotes over the last weeks: renewals for clients renewing, new terms, growth and a few that went nowhere. */
export function seedQuotes(clients: readonly SeedClient[], products: readonly PriceListProduct[], contracts: StoredContract[], nowIso: string): StoredQuote[] {
  // Clients renewing or onboarding first: they are the ones with quotes going.
  const order = clients.toSorted((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  return QUOTE_PLAN.map(([status, age], i) => {
    const client = order[i % order.length] as SeedClient;
    const rand = random(`${client.id}:q${i}`);
    const created = addDays(TODAY, -age);
    const plan = products.find((p) => p.kind === "plan" && p.name === client.plan);
    const growth = client.seats >= 4 && rand() < 0.4 ? 2 : 0;
    const seats = Math.max(1, client.seats + growth);
    const lines: StoredQuoteLine[] = [plan ? { id: plan.id, quantity: seats } : { id: planId(client.plan), name: client.plan, price: Math.round(client.mrr / Math.max(1, client.seats)), quantity: seats }];
    for (const p of sellable(products, client.location).filter((x) => x.kind === "addon")) if (rand() < 0.5) lines.push({ id: p.id, quantity: p.id === "a-locker" ? Math.max(1, Math.round(client.seats / 3)) : 1 });
    const sent = status === "draft" ? undefined : addDays(created, 1);
    const stored: StoredQuote = {
      clientId: client.id,
      contact: client.contacts[0]?.name ?? "",
      created,
      customer: client.name,
      id: `q-${1018 + i}`,
      lines,
      location: client.location,
      logo: client.logo,
      number: `Q-${1018 + i}`,
      owner: client.owner,
      status: status === "expired" ? "sent" : status,
      validDays: status === "expired" ? VALID_DAYS : age > 20 ? 30 : VALID_DAYS,
      version: rand() < 0.25 && status !== "draft" ? 2 : 1,
      ...(sent && { sent }),
    };
    if (status === "viewed") stored.viewAt = at(addDays(sent ?? created, 1), 9, 30);
    // One just sent is opened a couple of minutes into the demo, and the inbox says so.
    if (status === "sent" && i === 2) stored.viewAt = new Date(Date.parse(nowIso) + 2 * 60_000).toISOString();
    if (status === "accepted" || status === "declined") stored.decided = addDays(sent ?? created, 3 + Math.floor(rand() * 5));
    // An accepted quote for a client now signing became that contract.
    if (status === "accepted") {
      const made = contracts.find((c) => c.clientId === client.id && (c.status === "awaiting" || c.status === "draft") && !c.quoteId);
      if (made) {
        stored.contractId = made.id;
        made.quoteId = stored.id;
      }
    }
    return stored;
  });
}

function rank(c: SeedClient) {
  if (c.status === "Onboarding") return 0;
  if (c.status === "Renewing") return 1;
  if (c.status === "Ending") return 3;
  return 2;
}

/**
 * A quote a lead already lists, kept here under its own id and number so
 * the lead's links open it. Its one line is the plan at the price that
 * makes the lead's monthly figure.
 */
export function quoteFromLead(q: LeadQuoteSeed & { lead: QuoteLead }): StoredQuote {
  const seats = Math.max(1, q.seats ?? q.lead.seats ?? 1);
  const plan = q.plan ?? "Desks";
  const sent = q.status === "draft" ? undefined : (q.sent ?? addDays(TODAY, -20));
  const until = q.expires ?? addDays(sent ?? TODAY, VALID_DAYS);
  // Expired is worked out from the dates, so an expired one ends before today whatever the lead says.
  const validDays = q.status === "expired" ? Math.max(1, Math.min(daysBetween(sent ?? TODAY, until), daysBetween(sent ?? TODAY, TODAY) - 1)) : Math.max(1, daysBetween(sent ?? TODAY, until));
  return {
    clientId: q.lead.clientId ?? null,
    contact: q.lead.contact ?? "",
    created: sent ? addDays(sent, -1) : TODAY,
    customer: q.lead.company,
    id: q.id,
    leadId: q.lead.id,
    lines: [{ id: planId(plan), name: plan, price: Math.round(q.monthly / seats / (1 - QUOTE_DISCOUNT)), quantity: seats }],
    location: q.lead.location ?? "Atlas House",
    logo: q.lead.company,
    number: q.number,
    owner: q.lead.owner ?? team[0]?.name ?? "",
    status: q.status === "expired" ? "sent" : q.status,
    validDays,
    version: 1,
    ...(sent && { sent }),
    ...(q.status === "viewed" && sent && { viewAt: at(addDays(sent, 1), 10, 0) }),
    ...((q.status === "accepted" || q.status === "declined") && { decided: sent && addDays(sent, 3) <= TODAY ? addDays(sent, 3) : TODAY }),
  };
}
