import type { Lead, LeadActivity, LeadQuote, LeadSource, LeadSpaceKind, LeadStage, LeadTask, LeadTour } from "@/components/screens/lead-record";
import { leadWizard } from "@/demo/lead-wizard";
import { leadRecord } from "@/demo/screens/lead-record";
import { salesPipeline } from "@/demo/screens/sales-pipeline";
import { hash } from "@/lib/names";

/**
 * The first leads at Meridian Works: Halcyon Bio as the lead record demo
 * tells it, the pipeline demo's deals as leads (with their own history),
 * and a few more for variety: people after a desk, an event, a broker's
 * big office. Contacts, quotes and tasks are generated from each one.
 * Only the mock uses this file; a real backend returns the leads.
 */

/** A lead as the mock keeps it: the record's lead with its timeline, quotes and tasks. */
export interface StoredLead extends Lead {
  /** YYYY-MM-DD it entered its stage. */
  since: string;
  activity: LeadActivity[];
  /** The lead's own summary of its quotes; the quotes themselves live in contracts. */
  quotes: StoredQuote[];
  tasks: LeadTask[];
  /** The client a won lead became, in the clients area. */
  clientId?: string;
  /** Who sent them, for referrals, partners and brokers. */
  referrer?: string;
  /** The pipeline column a proposal was last moved to, when one was picked there. */
  pipelineStage?: "proposal" | "negotiating";
}

export interface StoredQuote extends LeadQuote {
  /** ISO time a sent quote counts as opened by the contact, the way the inbox tells it. */
  viewAt?: string;
}

export const TODAY = leadRecord.today;
export const STAFF = leadRecord.owners;
export const YOU = leadRecord.me ?? STAFF[0] ?? "You";
export const LOCATIONS = leadRecord.locations;
export const MUST_HAVES = leadRecord.mustHaveOptions ?? [];
export const RATES = leadWizard.rates ?? {};
export const LOST_REASONS = ["Price", "Went elsewhere", "Too far", "Timing", "Size didn't fit", "No response"];
/** New monthly revenue to sign, by month. */
export const TARGETS = salesPipeline.targets;
/** Tours other teams booked at each location, so a slot for a lead steers around them. */
export const OTHER_TOURS = salesPipeline.tours.map((t, i) => ({ ...t, label: ["Member visit", "Partner walk-through", "Press visit"][i % 3] }));

const DAY = 86_400_000;
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
export const addDays = (d: string, n: number) => new Date(ms(d) + n * DAY).toISOString().slice(0, 10);
const slug = (name: string) => name.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "").slice(0, 22) || "lead";
/** "Halvard & Sons Architects" reads as halvardsons: the first two words that say who they are. */
const domainOf = (name: string) =>
  name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[^a-z\s]/g, "")
    .split(/\s+/)
    .filter((w) => w && !["and", "co", "the"].includes(w))
    .slice(0, 2)
    .join("") || "lead";
const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "");
const TLD: Record<string, string> = { "Atlas House": "ma", "Canal Studio": "nl", Riverside: "pt" };
const PHONE: Record<string, (n: number) => string> = {
  "Atlas House": (n) => `+212 6 ${String(n).slice(0, 2)} ${String(n).slice(2, 4)} ${String(n).slice(4, 6)} ${String(n).slice(6, 8)}`,
  "Canal Studio": (n) => `+31 6 ${String(n).slice(0, 4)} ${String(n).slice(4, 8)}`,
  Riverside: (n) => `+351 91 ${String(n).slice(0, 3)} ${String(n).slice(3, 7)}`,
};

interface Spec {
  id: string;
  name: string;
  kind?: Lead["kind"];
  stage: LeadStage;
  lostFrom?: LeadStage;
  lostReason?: string;
  source: LeadSource;
  referrer?: string;
  owner: string;
  value: number;
  seats: number;
  kinds?: LeadSpaceKind[];
  /** Preferred first. */
  locations: string[];
  moveIn: string | null;
  budget?: { min: number | null; max: number | null };
  mustHaves?: string[];
  /** "Name, Role". */
  contact: string;
  /** A free-mail address for people. */
  email?: string;
  created: string;
  since: string;
  next?: { text: string; due: string };
  tour?: { date: string; at: string };
  tags?: string[];
  /** Quotes as "status:monthly:sent", newest last. */
  quotes?: string[];
  clientId?: string;
}

/** The pipeline demo's deals as leads, plus a few of our own. */
const SPECS: Spec[] = [
  { contact: "Erik Halvard, Partner", created: "2026-12-08", id: "ld-1031", locations: ["Atlas House"], moveIn: "2027-03-01", name: "Halvard & Sons Architects", next: { due: "2026-12-21", text: "Send floor plans for the 3rd floor" }, owner: "Karim Haddad", referrer: "Riviera Labs", seats: 12, since: "2026-12-09", source: "referral", stage: "contacted", tags: ["Architecture"], value: 3900 },
  { contact: "Ada Mensah, Founder", created: "2026-12-26", id: "ld-1043", kinds: ["hot-desk", "meeting"], locations: ["Riverside"], moveIn: "2027-01-11", name: "Brightloom Studio", next: { due: "2026-12-27", text: "Email hot desk pricing" }, owner: "Yuki Tanaka", seats: 2, since: "2026-12-26", source: "phone", stage: "contacted", tags: ["Design"], value: 640 },
  { contact: "Tom Okafor, CFO", created: "2026-12-02", id: "ld-1024", locations: ["Riverside", "Atlas House"], moveIn: "2027-02-15", name: "Juniper Ledger", owner: "Noah Berger", seats: 4, since: "2026-12-02", source: "event", stage: "new", tags: ["Fintech"], value: 1280 },
  { budget: { max: 7000, min: 5500 }, contact: "Dr. Hana Sato, COO", created: "2026-12-21", id: "ld-1039", kinds: ["office", "meeting"], locations: ["Atlas House"], moveIn: "2027-04-01", mustHaves: ["Parking", "24/7 access"], name: "Northgate Biotech", next: { due: "2027-01-04", text: "Call about lab-adjacent space" }, owner: "Salma Idrissi", seats: 18, since: "2026-12-22", source: "website", stage: "contacted", tags: ["Biotech"], value: 6200 },
  { contact: "Felix Brandt, CTO", created: "2026-12-04", id: "ld-1027", locations: ["Riverside"], moveIn: "2027-02-01", mustHaves: ["Bike storage"], name: "Saltmarsh Robotics", next: { due: "2026-12-19", text: "Reschedule the tour they missed" }, owner: "Noah Berger", seats: 9, since: "2026-12-10", source: "website", stage: "tour", tags: ["Hardware"], value: 2880 },
  { contact: "Jonas Weber, Producer", created: "2026-12-18", id: "ld-1036", locations: ["Atlas House"], moveIn: "2027-01-25", name: "Pebble Hill Games", next: { due: "2026-12-29", text: "Show the quiet floor" }, owner: "Salma Idrissi", seats: 8, since: "2026-12-22", source: "referral", referrer: "Northwind Analytics", stage: "tour", tags: ["Games"], tour: { at: "14:00", date: "2026-12-29" }, value: 2400 },
  { contact: "Lucía Ferrer, Director", created: "2026-12-20", id: "ld-1038", locations: ["Canal Studio"], moveIn: "2027-01-11", name: "Arcadia Translation", next: { due: "2026-12-30", text: "Bring the meeting room rates" }, owner: "Yuki Tanaka", seats: 3, since: "2026-12-23", source: "website", stage: "tour", tour: { at: "11:30", date: "2026-12-30" }, value: 900 },
  { budget: { max: 4500, min: 4000 }, contact: "Daniel Achterberg, Partner", created: "2026-11-24", id: "ld-1019", kinds: ["office"], locations: ["Canal Studio"], moveIn: "2027-02-01", mustHaves: ["Phone booths", "Lockers"], name: "Orchard Legal", next: { due: "2026-12-23", text: "Answer their questions on the lease" }, owner: "Inès Laurent", quotes: ["viewed:4400:2026-12-01"], seats: 11, since: "2026-12-01", source: "broker", referrer: "Hendrix Real Estate", stage: "proposal", tags: ["Legal"], value: 4400 },
  { contact: "Marta Nowak, Office manager", created: "2026-12-12", id: "ld-1034", locations: ["Atlas House"], moveIn: "2027-03-01", mustHaves: ["Parking"], name: "Ferrous Logistics", next: { due: "2027-01-05", text: "Review the proposal on a call" }, owner: "Lena Fischer", quotes: ["sent:2100:2026-12-21"], seats: 7, since: "2026-12-21", source: "partner", referrer: "Atlas Legal", stage: "proposal", tags: ["Logistics"], value: 2100 },
  { contact: "Sam Whitlock, Founder", created: "2026-12-14", id: "ld-1035", kinds: ["hot-desk"], locations: ["Riverside"], moveIn: "2027-01-11", name: "Bramble Coffee Co.", next: { due: "2027-01-06", text: "Follow up after the holidays" }, owner: "Noah Berger", quotes: ["sent:480:2026-12-19"], seats: 2, since: "2026-12-19", source: "walk-in", stage: "proposal", tags: ["Food"], value: 480 },
  { budget: { max: 5800, min: 5000 }, contact: "Olivia Grant, COO", created: "2026-12-03", id: "ld-1025", kinds: ["office", "meeting"], locations: ["Atlas House"], moveIn: "2027-01-04", mustHaves: ["24/7 access", "Natural light"], name: "Westbrook Capital Advisors", next: { due: "2026-12-28", text: "Send revised terms for 24 months" }, owner: "Salma Idrissi", quotes: ["viewed:5900:2026-12-10", "draft:5600:"], seats: 14, since: "2026-12-16", source: "referral", referrer: "Bosphorus Systems", stage: "proposal", tags: ["Finance", "Key account"], value: 5600 },
  { contact: "Ben Adeyemi, Publisher", created: "2026-12-15", id: "ld-1037", locations: ["Canal Studio"], moveIn: "2027-01-18", name: "Quillstone Publishing", next: { due: "2026-12-30", text: "Agree the start date" }, owner: "Yuki Tanaka", quotes: ["accepted:1380:2026-12-23"], seats: 4, since: "2026-12-23", source: "website", stage: "proposal", tags: ["Media"], value: 1380 },
  { clientId: "c17", contact: "Chloé Martin, Lab manager", created: "2026-11-20", id: "ld-1017", locations: ["Riverside"], moveIn: "2027-02-01", name: "Riviera Labs", owner: "Karim Haddad", quotes: ["accepted:1920:2026-12-08"], seats: 6, since: "2026-12-22", source: "partner", referrer: "Lisbon Science Park", stage: "won", tags: ["Research"], value: 1920 },
  { clientId: "c14", contact: "Grace Marlow, Partner", created: "2026-11-28", id: "ld-1021", kinds: ["office"], locations: ["Riverside"], moveIn: "2027-01-04", name: "Marlow & Finch", owner: "Noah Berger", quotes: ["accepted:2700:2026-12-12"], seats: 8, since: "2026-12-20", source: "referral", referrer: "Atlas Legal", stage: "won", tags: ["Legal"], value: 2700 },
  { contact: "Viktor Lund, CEO", created: "2026-12-05", id: "ld-1028", locations: ["Canal Studio"], moveIn: "2027-02-01", mustHaves: ["24/7 access"], name: "Ninefold Security", next: { due: "2026-12-29", text: "Follow up on the quote" }, owner: "Inès Laurent", quotes: ["viewed:1860:2026-12-14"], seats: 6, since: "2026-12-14", source: "event", stage: "proposal", tags: ["Security"], value: 1860 },
  { contact: "Aisha Rahman, Practice manager", created: "2026-12-11", id: "ld-1033", kinds: ["office", "meeting"], locations: ["Atlas House"], moveIn: "2027-03-01", mustHaves: ["Parking", "Showers"], name: "Lumen Health Partners", next: { due: "2026-12-31", text: "Walk the ground floor" }, owner: "Lena Fischer", seats: 10, since: "2026-12-23", source: "website", stage: "tour", tour: { at: "10:00", date: "2026-12-31" }, tags: ["Health"], value: 3300 },
  { contact: "Noor Haddou, Producer", created: "2026-12-01", id: "ld-1022", kinds: ["event", "meeting"], locations: ["Atlas House"], lostFrom: "proposal", lostReason: "Price", moveIn: "2027-01-11", name: "Silverline Events", owner: "Salma Idrissi", quotes: ["declined:1500:2026-12-09"], seats: 5, since: "2026-12-16", source: "event", stage: "lost", tags: ["Events"], value: 1500 },
  { contact: "Paolo Ricci, Owner", created: "2026-11-30", id: "ld-1020", kinds: ["hot-desk"], locations: ["Riverside"], lostFrom: "tour", lostReason: "Too far", moveIn: "2027-01-04", name: "Harbor & Vine Wines", owner: "Yuki Tanaka", seats: 2, since: "2026-12-09", source: "walk-in", stage: "lost", value: 620 },
  // Our own, for variety: people, an event, a broker's big office.
  { contact: "Amal Benali, Designer", created: "2026-12-27", email: "amal.benali@gmail.com", id: "ld-1046", kind: "person", kinds: ["hot-desk"], locations: ["Atlas House"], moveIn: "2027-01-04", name: "Amal Benali", next: { due: "2026-12-28", text: "Call to qualify" }, owner: "Karim Haddad", seats: 1, since: "2026-12-27", source: "website", stage: "new", value: 180 },
  { contact: "Tomás Pereira, Developer", created: "2026-12-19", email: "tomas.pereira@proton.me", id: "ld-1040", kind: "person", kinds: ["dedicated"], locations: ["Riverside"], moveIn: "2027-01-11", mustHaves: ["Lockers", "24/7 access"], name: "Tomás Pereira", next: { due: "2026-12-29", text: "Send the dedicated desk photos" }, owner: "Lena Fischer", seats: 1, since: "2026-12-20", source: "walk-in", stage: "contacted", value: 320 },
  { budget: { max: 1500, min: 900 }, contact: "Floor Visser, Community lead", created: "2026-12-24", id: "ld-1045", kinds: ["event"], locations: ["Canal Studio"], moveIn: "2027-02-12", name: "Delta Founders Meetup", next: { due: "2026-12-30", text: "Hold the canal deck for Feb 12" }, owner: "Inès Laurent", seats: 60, since: "2026-12-24", source: "event", stage: "new", tags: ["Community"], value: 1200 },
  { budget: { max: 9500, min: 8000 }, contact: "Jasper de Boer, Head of Workplace", created: "2026-12-17", id: "ld-1041", kinds: ["office", "meeting"], locations: ["Canal Studio", "Riverside"], moveIn: "2027-03-15", mustHaves: ["Natural light", "Bike storage", "Showers"], name: "Oriel Climate", next: { due: "2026-12-29", text: "Book a tour" }, owner: "Salma Idrissi", referrer: "Hendrix Real Estate", seats: 22, since: "2026-12-18", source: "broker", stage: "contacted", tags: ["Climate", "Series B"], value: 8800 },
  { contact: "Sabine Aubert, Coach", created: "2026-12-26", email: "sabine.aubert@outlook.com", id: "ld-1044", kind: "person", kinds: ["meeting"], locations: ["Riverside"], moveIn: null, name: "Sabine Aubert", owner: "Noah Berger", referrer: "Grace Marlow", seats: 1, since: "2026-12-26", source: "referral", stage: "new", value: 240 },
  { contact: "Yassine Chraibi, COO", created: "2026-12-10", id: "ld-1032", kinds: ["office"], locations: ["Atlas House"], moveIn: "2027-04-01", mustHaves: ["Parking", "Phone booths"], name: "Moraga Health Tech", next: { due: "2027-01-05", text: "Prepare the floor plan" }, owner: "Karim Haddad", seats: 30, since: "2026-12-21", source: "partner", referrer: "Casablanca Tech Hub", stage: "tour", tags: ["Health"], tour: { at: "10:00", date: "2027-01-05" }, value: 10500 },
  { contact: "Ines Moreau, Founder", created: "2026-11-18", id: "ld-1016", locations: ["Canal Studio"], lostFrom: "contacted", lostReason: "No response", moveIn: "2027-01-04", name: "Kitebird Travel", owner: "Lena Fischer", seats: 3, since: "2026-12-12", source: "website", stage: "lost", value: 960 },
];

/** What a lead came in through, as its first timeline entry reads. */
const CAME_IN: Record<LeadSource, string> = {
  broker: "Came in through a broker",
  event: "Met at an event",
  partner: "Came in through a partner",
  phone: "Called in",
  referral: "Came in on a referral",
  website: "Came in from the website form",
  "walk-in": "Walked in",
};
const STAGE_WORD: Record<LeadStage, string> = { contacted: "Contacted", lost: "Lost", new: "New", proposal: "Proposal", tour: "Tour booked", won: "Won" };

/** Space a team of that size usually takes. */
const kindsFor = (seats: number): LeadSpaceKind[] => (seats <= 3 ? ["hot-desk"] : seats <= 9 ? ["dedicated", "meeting"] : ["office", "meeting"]);
const planFor = (kinds: LeadSpaceKind[]) => (kinds.includes("office") ? "Private office" : kinds.includes("dedicated") ? "Dedicated desks" : kinds.includes("event") ? "Event hire" : kinds.includes("meeting") ? "Meeting rooms" : "Hot desks");
const minutesOf = (hm: string) => {
  const [h, m] = hm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};
/** A time on a day, local, the way the record keeps it. */
const at = (day: string, h: number, m = 0) => `${day}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;

/** The pipeline demo's history for a company, in the record's terms. */
function demoHistory(name: string): LeadActivity[] {
  const deal = salesPipeline.deals.find((d) => d.company === name);
  return (deal?.activity ?? []).map((a) => ({ at: a.at, by: a.by, id: `${a.id}-${slug(name).slice(0, 6)}`, kind: a.kind, text: a.text, ...(a.kind === "call" && { minutes: 15, outcome: "connected" as const }) }));
}

let quoteNo = 420;

function build(spec: Spec): StoredLead {
  const seed = hash(spec.name);
  const [person = spec.name, role = ""] = spec.contact.split(/,\s*/);
  const first = plain(person.replace(/^Dr\.\s*/, "").split(" ")[0] ?? "");
  const place = spec.locations[0] ?? "Atlas House";
  const website = spec.kind === "person" ? "" : `${domainOf(spec.name)}.${TLD[place] ?? "com"}`;
  const email = spec.email ?? `${first}@${website}`;
  const phone = (PHONE[place] ?? PHONE["Atlas House"])?.(10_000_000 + (seed % 89_999_999)) ?? "";
  const kinds = spec.kinds ?? kindsFor(spec.seats);
  const budget = spec.budget ?? { max: Math.round((spec.value * 1.1) / 100) * 100, min: seed % 3 === 0 ? null : Math.round((spec.value * 0.8) / 100) * 100 };
  const tour: LeadTour | null = spec.tour ? { date: spec.tour.date, end: minutesOf(spec.tour.at) + 45, location: place, start: minutesOf(spec.tour.at) } : null;

  // The timeline: how it came in, then the demo's own history, then each step to where it stands.
  const activity: LeadActivity[] = [{ at: at(spec.created, 9 + (seed % 8), (seed >> 3) % 60), by: spec.source === "website" ? "Website" : spec.owner, id: `${spec.id}-in`, kind: "stage", text: spec.referrer ? `${CAME_IN[spec.source]} from ${spec.referrer}` : CAME_IN[spec.source] }];
  const history = demoHistory(spec.name).filter((a) => a.kind !== "stage");
  activity.push(...history);
  const order: LeadStage[] = ["new", "contacted", "tour", "proposal", "won"];
  const reached = order.indexOf(spec.stage === "lost" ? (spec.lostFrom ?? "new") : spec.stage);
  if (reached >= 1 && !history.some((a) => a.kind === "call" || a.kind === "email")) {
    activity.push({ at: at(addDays(spec.created, 1), 10, 15), by: spec.owner, id: `${spec.id}-c1`, kind: "call", minutes: 10 + (seed % 20), outcome: "connected", text: `Qualified: ${spec.seats === 1 ? "one person" : `${spec.seats} people`}, ${planFor(kinds).toLowerCase()}` });
  }
  for (const [i, stage] of order.slice(1, Math.max(1, reached + 1)).entries()) {
    const day = stage === spec.stage || (spec.stage === "lost" && stage === spec.lostFrom) ? spec.since : addDays(spec.created, i + 1);
    if (stage === "won") continue;
    activity.push({ at: at(day > TODAY ? TODAY : day, 11, 5 + i), by: spec.owner, id: `${spec.id}-s${i}`, kind: "stage", text: `Moved to ${STAGE_WORD[stage]}` });
  }

  const quotes: StoredQuote[] = [];
  for (const q of spec.quotes ?? []) {
    const [status = "draft", monthly = "0", sent = ""] = q.split(":");
    quoteNo += 7 + (seed % 5);
    const number = `Q-2026-0${quoteNo}`;
    const quote: StoredQuote = { id: `qt-0${quoteNo}`, monthly: Number(monthly), number, plan: planFor(kinds), seats: spec.seats, status: status as LeadQuote["status"], ...(sent && { expires: addDays(sent, 30), sent }), ...(!sent && { expires: addDays(TODAY, 30) }) };
    quotes.push(quote);
    if (sent) activity.push({ at: at(sent, 15, 20), by: spec.owner, id: `${spec.id}-${quote.id}`, kind: "quote", text: `${number} sent, €${Number(monthly).toLocaleString("en")} a month` });
  }
  if (spec.stage === "won") activity.push({ at: at(spec.since, 16, 40), by: spec.owner, id: `${spec.id}-won`, kind: "stage", text: "Converted to a client" });
  if (spec.stage === "lost") activity.push({ at: at(spec.since, 17, 10), by: spec.owner, id: `${spec.id}-lost`, kind: "stage", text: `Lost: ${spec.lostReason ?? "No reason"}` });
  if (tour) activity.push({ at: at(addDays(spec.since, 0), 12, 30), by: spec.owner, id: `${spec.id}-tour`, kind: "tour", text: `Tour booked at ${tour.location}` });

  const tasks: LeadTask[] = [];
  if (spec.stage !== "won" && spec.stage !== "lost") {
    tasks.push({ due: addDays(TODAY, 2 + (seed % 6)), id: `${spec.id}-t1`, owner: spec.owner, text: spec.kind === "person" ? "Check desk availability for the move-in week" : "Confirm who signs on their side" });
    if (seed % 2 === 0) tasks.push({ due: addDays(spec.created, 1), done: true, id: `${spec.id}-t2`, owner: spec.owner, text: "Call to qualify" });
  }

  return {
    activity,
    contact: { email, name: person, phone, role },
    created: spec.created,
    id: spec.id,
    kind: spec.kind ?? "company",
    lostFrom: spec.lostFrom ?? null,
    lostReason: spec.lostReason ?? null,
    name: spec.name,
    needs: { budget, kinds, locations: spec.locations, moveIn: spec.moveIn, mustHaves: spec.mustHaves ?? [], teamSize: spec.seats },
    next: spec.next ?? null,
    owner: spec.owner,
    quotes,
    since: spec.since,
    source: spec.source,
    stage: spec.stage,
    tags: spec.tags ?? [],
    tasks,
    tour,
    value: spec.value,
    website,
    ...(spec.clientId && { clientId: spec.clientId }),
    ...(spec.referrer && { referrer: spec.referrer }),
  };
}

/** Halcyon Bio as the lead record demo has it, its quotes under the numbers contracts keeps. */
function halcyon(): StoredLead {
  const { lead, activity, quotes = [], tasks = [] } = leadRecord;
  return {
    ...lead,
    activity,
    quotes: quotes.map((q) => ({ ...q, id: `qt-${q.number.slice(-4)}` })),
    since: "2026-12-27",
    tasks,
    tour: lead.tour ?? null,
  };
}

/** Every lead the mock starts with, Halcyon Bio first. */
export function seedLeads(): StoredLead[] {
  quoteNo = 420;
  return [halcyon(), ...SPECS.map(build)];
}
