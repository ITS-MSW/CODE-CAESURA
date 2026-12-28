import type { DataViewSavedView } from "@/components/blocks/data-view";
import type { NewClient } from "@/components/blocks/client-wizard";
import type { LeadWizardRecord } from "@/components/blocks/lead-wizard";
import { type LeadBookedTour, leadScore } from "@/components/screens/lead-record";
import type { DealStage } from "@/components/screens/sales-pipeline";
import { authService } from "@/features/auth/service";
import { clientsService } from "@/features/clients/service";
import { inboxService, workspaceAt } from "@/features/shell/inbox-service";
import { createMockStore, latency } from "@/lib/mock/store";
import { addDays, LOCATIONS, LOST_REASONS, MUST_HAVES, OTHER_TOURS, RATES, STAFF, type StoredLead, type StoredQuote, seedLeads, TARGETS, TODAY, YOU } from "./mock-seed";
import {
  type Deal,
  type DealActivity,
  type DealChange,
  LEAD_STAGES,
  type Lead,
  type LeadActivity,
  type LeadConversion,
  type LeadDetail,
  type LeadList,
  type LeadPatch,
  type LeadPipeline,
  type LeadQuote,
  type LeadRow,
  type LeadSource,
  type LeadSpaceKind,
  type LeadStage,
  type LeadTask,
  type LeadTemperature,
  type LeadTour,
  type LeadUpdate,
  type LeadViewMemory,
  type LeadWizardOptions,
  type NewLead,
  type PipelineMemory,
} from "./types";

/** What the leads area needs from a backend. Swap `leadsService` for a real one. */
export interface LeadsService {
  /** Every lead, won and lost ones included, with saved views and where the list was left. */
  list(): Promise<LeadList>;
  /** One lead and its record, or null when there is no such lead. */
  get(id: string): Promise<LeadDetail | null>;
  /** What the new-lead form offers, with the leads and clients it checks duplicates against. */
  wizardOptions(): Promise<LeadWizardOptions>;
  /** Adds a lead from the new-lead form, and says so in the inbox. */
  create(input: NewLead): Promise<LeadRow>;
  /** Changes one lead's fields as the record reports them: stage, owner, value, needs, next step, contact... */
  update(id: string, fields: LeadUpdate): Promise<LeadRow>;
  /**
   * Sets fields on several leads, all or none: bulk actions and board moves.
   * Stage moves are logged under `batch`; the same call with `undo` takes those entries back.
   */
  change(changes: { id: string; patch: LeadPatch }[], options?: { batch?: string; undo?: boolean }): Promise<LeadRow[]>;
  /** The leads as the pipeline's deals, with targets, the tours booked and how the pipeline was left. */
  pipeline(): Promise<LeadPipeline>;
  /**
   * A deal changed on the pipeline: its stage, numbers, next step or
   * timeline, kept on the lead it is. Won makes the client, as Convert
   * does, and says what it made; a lost one is reopened first.
   */
  updateDeal(id: string, change: DealChange): Promise<LeadConversion | null>;
  /** A deal added from a pipeline column becomes a lead with its first entries, and says so in the inbox. */
  addDeal(deal: Deal, log: LeadActivity[]): Promise<LeadRow>;
  /** Takes a lead added from the pipeline back out, as undoing its quick add does. */
  removeDeal(id: string): Promise<void>;
  /** Keeps the pipeline's board or table and its filters for the next visit. */
  rememberPipeline(memory: Partial<PipelineMemory>): Promise<void>;

  // The list
  saveViews(views: DataViewSavedView[]): Promise<void>;
  remember(memory: LeadViewMemory): Promise<void>;

  // One lead's record
  addActivity(id: string, entry: LeadActivity): Promise<void>;
  removeActivity(id: string, entryId: string): Promise<void>;
  /** Puts an entry back where it was, for undo. */
  restoreActivity(id: string, entry: LeadActivity, index: number): Promise<void>;
  /** Books or moves the tour, and says so in the inbox. */
  bookTour(id: string, tour: LeadTour): Promise<void>;
  cancelTour(id: string, tour: LeadTour): Promise<void>;
  /** Makes the client the lead became and marks it won. Refuses a lead that is lost or already a client. */
  convert(id: string, lead: Lead): Promise<LeadConversion>;
  /** A quote changed on the lead's summary, like a draft sent; sending says so in the inbox. */
  updateQuote(id: string, quoteId: string, fields: Partial<Pick<LeadQuote, "status" | "sent">>): Promise<void>;
  addTask(id: string, task: LeadTask): Promise<void>;
  updateTask(id: string, taskId: string, fields: Partial<Pick<LeadTask, "text" | "due" | "done">>): Promise<void>;
  removeTask(id: string, taskId: string): Promise<void>;
  /** Puts a deleted task back where it was, for undo. */
  restoreTask(id: string, task: LeadTask, index: number): Promise<void>;
  /** Whether the record's details panel opens beside it. */
  setPanel(open: boolean): Promise<void>;
}

const store = createMockStore<StoredLead[]>("leads", seedLeads);
const views = createMockStore<DataViewSavedView[]>("lead-views", seedViews);
const memory = createMockStore<LeadViewMemory | null>("lead-view", () => null);
const prefs = createMockStore<{ panel: boolean }>("lead-prefs", () => ({ panel: true }));
const pipelinePrefs = createMockStore<PipelineMemory>("lead-pipeline", () => ({ filters: { locations: [], needsAction: false, owners: [] }, view: "board" }));

/** Views a fresh workspace starts with: the hot ones, the follow-ups due and the stages as a board. */
function seedViews(): DataViewSavedView[] {
  const base = { density: "roomy", filters: {}, group: null, hidden: ["contact", "created", "tags", "source"], layout: "table", order: [], sort: [] } satisfies DataViewSavedView["state"];
  return [
    { id: "hot", name: "Hot", state: { ...base, filters: { temperature: { type: "select", values: ["Hot"] } }, sort: [{ dir: "desc", id: "value" }] } },
    { id: "follow-up", name: "Follow up", state: { ...base, filters: { next: { from: null, to: TODAY, type: "range" } }, group: "owner", sort: [{ dir: "asc", id: "next" }] } },
    { id: "stages", name: "Stages", state: { ...base, group: "stage", layout: "board" } },
  ];
}

const MAX_TAGS = 12;
const MAX_VIEWS = 20;
const MAX_TEAM = 1000;
const MAX_VALUE = 1_000_000;
/** How long after a quote goes out the mock's contact opens it. */
const VIEWED_AFTER_MS = 120_000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const WEB = /^(?=.{3,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const AT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const LAYOUTS = new Set(["table", "list", "board"]);
const SOURCES = new Set<LeadSource>(["website", "referral", "event", "walk-in", "phone", "partner", "broker"]);
const KINDS = new Set<LeadSpaceKind>(["hot-desk", "dedicated", "office", "meeting", "event"]);
const ACTIVITY_KINDS = new Set<LeadActivity["kind"]>(["email", "call", "tour", "note", "stage", "quote", "task"]);
const QUOTE_STATUSES = new Set<LeadQuote["status"]>(["draft", "sent", "viewed", "accepted", "declined", "expired"]);
const STAGE_WORD: Record<LeadStage, string> = { contacted: "Contacted", lost: "Lost", new: "New", proposal: "Proposal", tour: "Tour booked", won: "Won" };
const LOCATION_NAMES = LOCATIONS.map((l) => l.name);
/** The country each location's clients are in, for the client a lead becomes. */
const COUNTRY: Record<string, string> = { "Atlas House": "MA", "Canal Studio": "NL", Riverside: "PT" };

const ms = (d: string) => Date.parse(`${d.slice(0, 10)}T00:00:00Z`);
const freshId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const author = () => authService.current()?.user.name ?? YOU;
const clean = (text: string) => text.trim().replace(/\s+/g, " ");
const isOpen = (stage: LeadStage) => stage !== "won" && stage !== "lost";
const bucketOf = (stage: LeadStage) => (stage === "won" ? "won" : stage === "lost" ? "lost" : "open");
const nowLocal = () => {
  const d = new Date();
  return `${TODAY}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};
const hm = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
const tourDay = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC", weekday: "short" });
const euro = (n: number) => new Intl.NumberFormat("en-IE", { currency: "EUR", maximumFractionDigits: 0, style: "currency" }).format(n);
const temperatureOf = (score: number): LeadTemperature => (score >= 70 ? "Hot" : score >= 40 ? "Warm" : "Cold");
const byNewest = (a: StoredLead, b: StoredLead) => b.created.localeCompare(a.created) || a.name.localeCompare(b.name);

function find(id: string): StoredLead {
  const found = store.read().find((l) => l.id === id);
  if (!found) throw new Error("That lead no longer exists.");
  return found;
}

function save(id: string, change: (l: StoredLead) => StoredLead): StoredLead {
  find(id);
  let next: StoredLead | undefined;
  store.update((all) =>
    all.map((l) => {
      if (l.id !== id) return l;
      next = change(l);
      return next;
    }),
  );
  return next as StoredLead;
}

/** The lead as the record knows it, without what only the mock keeps. */
function leadOf(l: StoredLead): Lead {
  const { activity: _a, quotes: _q, tasks: _t, since: _s, clientId: _c, referrer: _r, pipelineStage: _p, ...lead } = l;
  return lead;
}

/** A sent quote counts as opened a little after it went out, the way the inbox tells it. */
const settledQuote = (q: StoredQuote): StoredQuote => (q.status === "sent" && q.viewAt && Date.parse(q.viewAt) <= Date.now() ? { ...shownQuote(q), status: "viewed" } : q);
const shownQuote = ({ viewAt: _v, ...q }: StoredQuote): LeadQuote => q;
/** Quotes furthest along first, the way the list names one. */
const QUOTE_RANK: Record<LeadQuote["status"], number> = { accepted: 0, declined: 5, draft: 3, expired: 4, sent: 2, viewed: 1 };

function rowOf(l: StoredLead): LeadRow {
  const { total } = leadScore(leadOf(l), l.activity, TODAY);
  const touches = l.activity.filter((a) => a.kind === "email" || a.kind === "tour" || (a.kind === "call" && a.outcome === "connected")).map((a) => a.at.slice(0, 10));
  const best = l.quotes.map(settledQuote).toSorted((a, b) => QUOTE_RANK[a.status] - QUOTE_RANK[b.status])[0];
  return {
    contact: { email: l.contact.email, name: l.contact.name },
    created: l.created,
    id: l.id,
    kind: l.kind,
    kinds: l.needs.kinds,
    locations: l.needs.locations,
    logo: l.logo ?? l.name,
    lostFrom: l.lostFrom ?? null,
    lostReason: l.lostReason ?? null,
    moveIn: l.needs.moveIn,
    name: l.name,
    next: l.next,
    owner: l.owner,
    quote: best ? { number: best.number, status: best.status } : null,
    score: total,
    since: l.since,
    source: l.source,
    stage: l.stage,
    tags: l.tags,
    teamSize: l.needs.teamSize,
    temperature: temperatureOf(total),
    touched: touches.length ? touches.toSorted().at(-1) ?? null : null,
    tour: l.tour ?? null,
    value: l.value,
    ...(l.clientId && { clientId: l.clientId }),
  };
}

/** Tours on the calendar, so a slot for one lead steers around the others. */
function bookedTours(all: StoredLead[], except?: string): LeadBookedTour[] {
  return [...all.filter((l) => l.id !== except && l.tour && isOpen(l.stage)).map((l) => ({ ...(l.tour as LeadTour), label: l.name })), ...OTHER_TOURS];
}

const checkOwner = (owner: string) => {
  if (!STAFF.includes(owner)) throw new Error("Pick an owner from the team.");
};
const checkDate = (d: string | null | undefined, what: string) => {
  if (d != null && (!DATE.test(d) || Number.isNaN(ms(d)))) throw new Error(`That ${what} isn't a date.`);
};
function checkText(text: string, what: string, max = 200) {
  const t = clean(text);
  if (t.length > max) throw new Error(`Keep the ${what} under ${max} characters.`);
  return t;
}

function cleanTags(tags: string[]): string[] {
  const out: string[] = [];
  for (const raw of tags) {
    const tag = clean(raw);
    if (!tag) continue;
    if (tag.length > 24) throw new Error(`Keep tags under 24 characters: “${tag.slice(0, 24)}…”`);
    if (!out.some((t) => t.toLowerCase() === tag.toLowerCase())) out.push(tag);
  }
  if (out.length > MAX_TAGS) throw new Error(`A lead can have up to ${MAX_TAGS} tags.`);
  return out;
}

function cleanNeeds(needs: Lead["needs"]): Lead["needs"] {
  if (!Number.isInteger(needs.teamSize) || needs.teamSize < 1 || needs.teamSize > MAX_TEAM) throw new Error(`Team size runs from 1 to ${MAX_TEAM}.`);
  if (needs.kinds.some((k) => !KINDS.has(k))) throw new Error("Pick the kinds of space from the list.");
  if (needs.locations.some((l) => !LOCATION_NAMES.includes(l))) throw new Error("Pick locations from the list.");
  checkDate(needs.moveIn, "move-in");
  const { min, max } = needs.budget;
  for (const n of [min, max]) if (n !== null && (!(n >= 0) || n > MAX_VALUE)) throw new Error("That budget doesn't look right.");
  if (min !== null && max !== null && min > max) throw new Error("The budget's low end is above its high end.");
  return { ...needs, kinds: [...new Set(needs.kinds)], locations: [...new Set(needs.locations)], mustHaves: cleanTags(needs.mustHaves) };
}

function cleanTour(t: LeadTour): LeadTour {
  checkDate(t.date, "tour day");
  if (!LOCATION_NAMES.includes(t.location)) throw new Error("Pick a location for the tour.");
  if (!Number.isInteger(t.start) || !Number.isInteger(t.end) || t.start < 0 || t.end > 24 * 60 || t.end <= t.start) throw new Error("That tour slot doesn't look right.");
  return { date: t.date, end: t.end, location: t.location, start: t.start };
}

function checkViews(list: DataViewSavedView[]): DataViewSavedView[] {
  if (list.length > MAX_VIEWS) throw new Error(`Keep up to ${MAX_VIEWS} views. Remove one first.`);
  const names = new Set<string>();
  const ids = new Set<string>();
  return list.map((v) => {
    const name = clean(v.name);
    if (!name) throw new Error("Give the view a name.");
    if (name.length > 40) throw new Error("Keep view names under 40 characters.");
    // "all" is the built-in view and "pipeline" the other tab, so neither can name a saved one.
    if (!/^[\w-]{1,40}$/.test(v.id) || v.id === "all" || v.id === "pipeline") throw new Error("That view has no usable id.");
    if (ids.has(v.id)) throw new Error("That view is already saved.");
    if (names.has(name.toLowerCase())) throw new Error(`There is already a view called “${name}”.`);
    if (!LAYOUTS.has(v.state.layout)) throw new Error("That view's layout can't be read.");
    ids.add(v.id);
    names.add(name.toLowerCase());
    return { id: v.id, name, state: v.state };
  });
}

/** A stage move as the timeline logs it. */
function stageText(from: StoredLead, to: LeadStage, reason?: string | null) {
  if (to === "lost") return `Lost: ${reason ?? "No reason"}`;
  if (from.stage === "lost") return `Reopened at ${STAGE_WORD[to]}`;
  return `Moved to ${STAGE_WORD[to]}`;
}

/** Validates and applies one patch, as `change` sends it. */
function patched(l: StoredLead, patch: LeadPatch): StoredLead {
  const next: StoredLead = { ...l };
  if (patch.owner !== undefined) {
    checkOwner(patch.owner);
    next.owner = patch.owner;
  }
  if (patch.tags !== undefined) next.tags = cleanTags(patch.tags);
  if (patch.stage !== undefined && patch.stage !== l.stage) {
    if (!(LEAD_STAGES as readonly string[]).includes(patch.stage)) throw new Error("Pick a stage.");
    if (l.clientId) throw new Error(`${l.name} is already a client.`);
    if (patch.stage === "won") throw new Error(`Convert ${l.name} from its record to win it.`);
    next.stage = patch.stage;
    next.since = TODAY;
    delete next.pipelineStage;
    if (patch.stage === "lost") {
      const reason = clean(patch.lostReason ?? "");
      if (!reason) throw new Error("Say why it was lost.");
      if (reason.length > 60) throw new Error("Keep the reason under 60 characters.");
      next.lostReason = reason;
      next.lostFrom = l.stage;
    } else {
      next.lostReason = null;
      next.lostFrom = null;
    }
  }
  return next;
}

function dealStage(l: StoredLead): DealStage {
  if (l.stage === "new" || l.stage === "contacted") return "lead";
  if (l.stage === "proposal") return l.pipelineStage ?? (l.quotes.length > 1 || l.quotes.some((q) => q.status === "accepted") ? "negotiating" : "proposal");
  return l.stage;
}
const DEAL_KIND: Record<LeadActivity["kind"], DealActivity["kind"]> = { call: "call", email: "email", note: "note", quote: "email", stage: "stage", task: "note", tour: "tour" };

function dealOf(l: StoredLead): Deal {
  const lostFrom = l.lostFrom && l.lostFrom !== "lost" ? dealStage({ ...l, stage: l.lostFrom }) : undefined;
  return {
    activity: l.activity
      .toSorted((a, b) => b.at.localeCompare(a.at))
      .slice(0, 12)
      .map((a) => ({ at: a.at.slice(0, 16), by: a.by, id: a.id, kind: DEAL_KIND[a.kind], text: a.text })),
    company: l.name,
    contact: [l.contact.name, l.contact.role].filter(Boolean).join(", "),
    id: l.id,
    location: l.needs.locations[0] ?? LOCATION_NAMES[0] ?? "",
    monthly: l.value,
    owner: l.owner,
    seats: l.needs.teamSize,
    since: l.since,
    stage: dealStage(l),
    start: l.needs.moveIn ?? addDays(TODAY, 30),
    ...(l.next && { next: l.next }),
    ...(l.lostReason && { lostReason: l.lostReason }),
    ...(lostFrom && { lostFrom }),
  };
}

/** The client a lead becomes, in the shape the clients area takes a new one. */
async function clientFrom(lead: Lead, accepted: LeadQuote | undefined): Promise<NewClient> {
  const options = await clientsService.wizardOptions();
  const place = options.locations.find((l) => l.name === lead.needs.locations[0]) ?? options.locations[0];
  if (!place) throw new Error("There is no location to put the client in.");
  const seats = Math.max(1, Math.min(500, accepted?.seats ?? lead.needs.teamSize));
  const range = options.seatRanges.find((r) => seats >= r.min && (r.max === null || seats <= r.max)) ?? options.seatRanges[0];
  const kinds = lead.needs.kinds;
  const wanted = kinds.includes("office") ? "Private office" : kinds.includes("dedicated") ? "Dedicated desk" : kinds.includes("hot-desk") ? "Hot desk" : undefined;
  const plan = seats > 40 ? (range?.plan ?? wanted) : (wanted ?? range?.plan);
  const perSeat = options.plans.find((p) => p.name === plan)?.perSeat ?? 0;
  const start = lead.needs.moveIn && lead.needs.moveIn >= options.today ? lead.needs.moveIn : options.today;
  const end = new Date(Date.UTC(Number(start.slice(0, 4)) + 1, Number(start.slice(5, 7)) - 1, Number(start.slice(8, 10)) - 1)).toISOString().slice(0, 10);
  return {
    address: "",
    autoRenew: true,
    billing: "monthly",
    city: place.city,
    country: COUNTRY[place.name] ?? "",
    deposit: 0,
    end,
    health: 0,
    locationId: place.id,
    logo: lead.logo ?? lead.name,
    monthly: accepted?.monthly ?? (lead.value || perSeat * seats),
    name: lead.name,
    owner: lead.owner,
    plan: plan ?? options.plans[0]?.name ?? "",
    seatRange: range?.id ?? "",
    seats,
    start,
    tags: lead.tags,
    termMonths: 12,
    vat: "",
    website: lead.website,
  };
}

/** Where a deal's column puts its lead: an early lead keeps New or Contacted, a proposal stays one either way. */
function leadStageOf(stage: Exclude<DealStage, "won">, l: Pick<StoredLead, "stage" | "lostFrom">): LeadStage {
  if (stage === "lead") {
    const from = l.stage === "lost" ? l.lostFrom : l.stage;
    return from === "new" || from === "contacted" ? from : "contacted";
  }
  if (stage === "negotiating") return "proposal";
  return stage;
}

/** Space a team of that size usually takes, for a lead added from the pipeline. */
const kindsFor = (seats: number): LeadSpaceKind[] => (seats <= 3 ? ["hot-desk"] : seats <= 9 ? ["dedicated", "meeting"] : ["office", "meeting"]);

/** A timeline entry as the record or the pipeline sends it, checked. */
function checkEntry(entry: LeadActivity): LeadActivity {
  if (!ACTIVITY_KINDS.has(entry.kind)) throw new Error("That can't go on the timeline.");
  if (!AT.test(entry.at)) throw new Error("That entry has no time.");
  const text = entry.text.trim();
  if (!text) throw new Error("Write something first.");
  if (text.length > 4000) throw new Error("Keep it under 4,000 characters.");
  return { ...entry, text };
}

/** The pipeline's entries in the record's terms, newest first, skipping ones already kept. */
function logged(l: StoredLead, log: readonly LeadActivity[], unlog: readonly string[]): LeadActivity[] {
  const gone = new Set(unlog);
  const kept = l.activity.filter((a) => !gone.has(a.id));
  const fresh = log.map(checkEntry).filter((a) => !kept.some((k) => k.id === a.id));
  return [...fresh.toSorted((a, b) => b.at.localeCompare(a.at)), ...kept];
}

/** A deal's numbers, place and next step on the lead, checked the way the record's are. */
function dealFields(l: StoredLead, fields: DealChange["fields"]): StoredLead {
  const next: StoredLead = { ...l, needs: { ...l.needs } };
  if (fields.company !== undefined) {
    const name = clean(fields.company);
    if (!name) throw new Error("Enter the company's name.");
    if (name.length > 80) throw new Error("Keep the name under 80 characters.");
    next.name = name;
  }
  if (fields.owner !== undefined) {
    checkOwner(fields.owner);
    next.owner = fields.owner;
  }
  if (fields.monthly !== undefined) {
    if (!(fields.monthly >= 0) || fields.monthly > MAX_VALUE) throw new Error("That value doesn't look right.");
    next.value = Math.round(fields.monthly);
  }
  if (fields.seats !== undefined) {
    if (!Number.isInteger(fields.seats) || fields.seats < 1 || fields.seats > MAX_TEAM) throw new Error(`Seats run from 1 to ${MAX_TEAM}.`);
    next.needs.teamSize = fields.seats;
  }
  if (fields.location !== undefined) {
    if (!LOCATION_NAMES.includes(fields.location)) throw new Error("Pick a location from the list.");
    next.needs.locations = [fields.location, ...l.needs.locations.filter((x) => x !== fields.location)];
  }
  if (fields.start !== undefined) {
    checkDate(fields.start, "move-in");
    next.needs.moveIn = fields.start;
  }
  if ("next" in fields) {
    const step = fields.next;
    if (step) {
      checkDate(step.due, "due date");
      const text = checkText(step.text, "next step");
      if (!text) throw new Error("Say what the next step is.");
      next.next = { due: step.due, text };
    } else next.next = null;
  }
  return next;
}

/** Makes the client a lead became and marks it won: Convert in the record, Won on the pipeline. */
async function makeClient(id: string, moveIn: string | null): Promise<LeadConversion> {
  const l = find(id);
  if (l.clientId) throw new Error(`${l.name} is already a client.`);
  if (l.stage === "lost") throw new Error(`Reopen ${l.name} before converting it.`);
  checkDate(moveIn, "move-in");
  const accepted = l.quotes.find((q) => q.status === "accepted");
  // The clients area makes the client and says so in the inbox; the lead only keeps where it went.
  const client = await clientsService.create(await clientFrom({ ...leadOf(l), needs: { ...l.needs, moveIn } }, accepted));
  save(id, (x) => {
    const { pipelineStage: _p, ...rest } = x;
    return { ...rest, clientId: client.id, lostFrom: null, lostReason: null, needs: { ...x.needs, moveIn }, next: null, since: TODAY, stage: "won", tour: null };
  });
  if (l.tour) await inboxService.withdraw(`leads:tour:${id}`);
  return { clientId: client.id, clientName: client.name };
}

function checkFilters(f: PipelineMemory["filters"]): PipelineMemory["filters"] {
  if (f.owners.some((o) => !STAFF.includes(o))) throw new Error("Pick owners from the team.");
  if (f.locations.some((l) => !LOCATION_NAMES.includes(l))) throw new Error("Pick locations from the list.");
  return { locations: [...new Set(f.locations)], needsAction: !!f.needsAction, owners: [...new Set(f.owners)] };
}

export const leadsService: LeadsService = {
  list: async () => {
    await latency();
    return {
      currency: "EUR",
      locations: LOCATION_NAMES,
      lostReasons: LOST_REASONS,
      memory: memory.read(),
      rows: store.read().toSorted(byNewest).map(rowOf),
      staff: STAFF,
      today: TODAY,
      views: views.read(),
      you: author(),
    };
  },
  get: async (id) => {
    await latency();
    const all = store.read();
    const found = all.find((l) => l.id === id);
    if (!found) return null;
    // Quotes opened since are shown as viewed, and kept that way.
    const l = found.quotes.some((q) => settledQuote(q) !== q) ? save(id, (x) => ({ ...x, quotes: x.quotes.map(settledQuote) })) : found;
    // Neighbours among the leads the list shows with it: open, won or lost.
    const peers = all.filter((x) => bucketOf(x.stage) === bucketOf(l.stage)).toSorted(byNewest);
    const i = peers.findIndex((x) => x.id === id);
    const prev = peers[i - 1];
    const next = peers[i + 1];
    return {
      next: next && { id: next.id, name: next.name },
      prev: prev && { id: prev.id, name: prev.name },
      record: {
        activity: l.activity,
        currency: "EUR",
        initialPanel: prefs.read().panel,
        lead: leadOf(l),
        locations: LOCATIONS,
        lostReasons: LOST_REASONS,
        me: author(),
        mustHaveOptions: MUST_HAVES,
        owners: STAFF,
        quotes: l.quotes.map(shownQuote),
        tasks: l.tasks,
        today: TODAY,
        tours: bookedTours(all, id),
      },
      row: rowOf(l),
    };
  },
  wizardOptions: async () => {
    const [clients] = await Promise.all([clientsService.list(), latency()]);
    const leads: LeadWizardRecord[] = store.read().map((l) => ({ id: l.id, kind: "lead", name: l.name, owner: l.owner, ...(l.contact.email && { email: l.contact.email }), ...(l.website && { domain: l.website }) }));
    const known: LeadWizardRecord[] = clients.rows.map((c) => {
      const domain = c.contact?.email.split("@")[1];
      return { id: c.id, kind: "client", name: c.name, owner: c.owner, ...(c.contact && { email: c.contact.email }), ...(domain && { domain }) };
    });
    return { currency: "EUR", defaultCountry: "NL", existing: [...leads, ...known], locations: LOCATIONS, me: author(), mustHaveOptions: MUST_HAVES, owners: STAFF, rates: RATES, today: TODAY };
  },
  create: async (input) => {
    await latency();
    const name = clean(input.name);
    if (!name) throw new Error(input.kind === "person" ? "Enter the person's name." : "Enter the company's name.");
    if (name.length > 80) throw new Error("Keep the name under 80 characters.");
    checkOwner(input.owner);
    if (!SOURCES.has(input.source)) throw new Error("Pick where they came from.");
    if (!(input.value >= 0) || input.value > MAX_VALUE) throw new Error("That value doesn't look right.");
    const email = input.contact.email.trim().toLowerCase();
    if (email && !EMAIL.test(email)) throw new Error("Enter a valid email address.");
    if (input.website && !WEB.test(input.website)) throw new Error("That website doesn't look right.");
    const needs = cleanNeeds(input.needs);
    if (input.next) checkDate(input.next.due, "due date");
    const me = author();
    const id = freshId("ld");
    const referrer = clean(input.referrer);
    const twin = input.duplicateOf ? store.read().find((l) => l.id === input.duplicateOf) : undefined;
    const activity: LeadActivity[] = [{ at: nowLocal(), by: me, id: freshId("a"), kind: "stage", text: referrer ? `Added, sent by ${referrer}` : "Added" }];
    if (input.duplicateOf) activity.unshift({ at: nowLocal(), by: me, id: freshId("a"), kind: "note", text: `Added though it matches ${twin?.name ?? "a record on file"}` });
    const lead: StoredLead = {
      activity,
      contact: { email, name: checkText(input.contact.name, "contact's name", 80), phone: checkText(input.contact.phone, "phone", 40), role: checkText(input.contact.role, "role", 80) },
      created: TODAY,
      id,
      kind: input.kind,
      logo: input.logo || name,
      lostFrom: null,
      lostReason: null,
      name,
      needs,
      next: input.next ? { due: input.next.due, text: checkText(input.next.text, "next step") } : null,
      owner: input.owner,
      quotes: [],
      since: TODAY,
      source: input.source,
      stage: "new",
      tags: [],
      tasks: [],
      tour: null,
      value: Math.round(input.value),
      website: input.website,
      ...(referrer && { referrer }),
    };
    store.update((all) => [...all, lead]);
    await inboxService.post({ href: `/leads/${id}`, key: `leads:added:${id}`, module: "leads", read: true, text: `You added ${name} as a lead`, workspace: workspaceAt(needs.locations[0] ?? "") });
    return rowOf(lead);
  },
  update: async (id, fields) => {
    await latency();
    const l = find(id);
    const next: StoredLead = { ...l };
    if (fields.stage !== undefined && fields.stage !== l.stage) {
      if (!(LEAD_STAGES as readonly string[]).includes(fields.stage)) throw new Error("Pick a stage.");
      if (l.clientId) throw new Error(`${l.name} is already a client.`);
      if (fields.stage === "won") throw new Error(`Convert ${l.name} to win it.`);
      next.stage = fields.stage;
      next.since = TODAY;
      delete next.pipelineStage;
    }
    if (fields.lostReason !== undefined) next.lostReason = fields.lostReason === null ? null : checkText(fields.lostReason, "reason", 60);
    if (fields.lostFrom !== undefined) next.lostFrom = fields.lostFrom;
    if (fields.owner !== undefined) {
      checkOwner(fields.owner);
      next.owner = fields.owner;
    }
    if (fields.source !== undefined) {
      if (!SOURCES.has(fields.source)) throw new Error("Pick where they came from.");
      next.source = fields.source;
    }
    if (fields.value !== undefined) {
      if (!(fields.value >= 0) || fields.value > MAX_VALUE) throw new Error("That value doesn't look right.");
      next.value = Math.round(fields.value);
    }
    if (fields.website !== undefined) {
      const site = fields.website.trim().replace(/^[a-z]+:\/\//i, "").replace(/^www\./i, "").replace(/\/.*$/, "").toLowerCase();
      if (site && !WEB.test(site)) throw new Error("That website doesn't look right.");
      next.website = site;
    }
    if (fields.needs !== undefined) next.needs = cleanNeeds(fields.needs);
    if (fields.next !== undefined) {
      if (fields.next) checkDate(fields.next.due, "due date");
      next.next = fields.next ? { due: fields.next.due, text: checkText(fields.next.text, "next step") } : null;
      if (next.next && !next.next.text) throw new Error("Say what the next step is.");
    }
    if (fields.tour !== undefined) next.tour = fields.tour ? cleanTour(fields.tour) : null;
    if (fields.tags !== undefined) next.tags = cleanTags(fields.tags);
    if (fields.contact) {
      const c = { ...l.contact };
      if (fields.contact.name !== undefined) c.name = checkText(fields.contact.name, "name", 80);
      if (fields.contact.role !== undefined) c.role = checkText(fields.contact.role, "role", 80);
      if (fields.contact.phone !== undefined) c.phone = checkText(fields.contact.phone, "phone", 40);
      if (fields.contact.email !== undefined) {
        const email = fields.contact.email.trim().toLowerCase();
        if (email && !EMAIL.test(email)) throw new Error("Enter a valid email address.");
        c.email = email;
      }
      next.contact = c;
    }
    return rowOf(save(id, () => next));
  },
  change: async (changes, options = {}) => {
    await latency();
    // Check every patch before keeping any, so a bulk action lands whole or not at all.
    const all = store.read();
    const missing = changes.filter((ch) => !all.some((l) => l.id === ch.id));
    if (missing.length) throw new Error(missing.length === 1 ? "That lead no longer exists." : `${missing.length} of those leads no longer exist.`);
    const byId = new Map(changes.map((ch) => [ch.id, ch.patch]));
    const me = author();
    const batch = options.batch ?? freshId("b");
    const next = all.map((l) => {
      const patch = byId.get(l.id);
      if (!patch) return l;
      const moved = patched(l, patch);
      const entryId = `${batch}:${l.id}`;
      // An undo takes back what the change logged; a change logs its stage move.
      if (options.undo) return { ...moved, activity: moved.activity.filter((a) => a.id !== entryId) };
      if (moved.stage === l.stage) return moved;
      return { ...moved, activity: [{ at: nowLocal(), by: me, id: entryId, kind: "stage" as const, text: stageText(l, moved.stage, moved.lostReason) }, ...moved.activity] };
    });
    store.write(next);
    return next.filter((l) => byId.has(l.id)).map(rowOf);
  },
  pipeline: async () => {
    await latency();
    const all = store.read();
    const left = pipelinePrefs.read();
    return {
      currency: "EUR",
      deals: all.toSorted(byNewest).map(dealOf),
      initialFilters: left.filters,
      initialView: left.view,
      locations: LOCATION_NAMES,
      staff: STAFF,
      targets: TARGETS,
      today: TODAY,
      tours: bookedTours(all).map(({ date, end, location, start }) => ({ date, end, location, start })),
      you: author(),
    };
  },

  updateDeal: async (id, { fields, log = [], unlog = [] }) => {
    await latency();
    const l = find(id);
    let next = dealFields(l, fields);
    next = { ...next, activity: logged(l, log, unlog) };
    const to = fields.stage;
    if (to !== undefined && to !== "won") {
      const stage = leadStageOf(to, l);
      if (l.clientId) throw new Error(`${l.name} is already a client.`);
      if (stage !== l.stage) {
        next.stage = stage;
        next.since = TODAY;
      }
      if (stage === "lost") {
        const reason = clean(fields.lostReason ?? l.lostReason ?? "");
        if (!reason) throw new Error("Say why it was lost.");
        if (reason.length > 60) throw new Error("Keep the reason under 60 characters.");
        next.lostReason = reason;
        if (l.stage !== "lost") next.lostFrom = l.stage;
      } else {
        next.lostReason = null;
        next.lostFrom = null;
      }
      // Proposal and Negotiating are both a proposal here; the column picked is kept for the board.
      if (to === "proposal" || to === "negotiating") next.pipelineStage = to;
      else delete next.pipelineStage;
    }
    if (to === "won" && !l.clientId && l.stage === "lost") {
      // Won straight from Lost: back where it was lost first, then converted.
      next = { ...next, lostFrom: null, lostReason: null, since: TODAY, stage: l.lostFrom && l.lostFrom !== "lost" ? l.lostFrom : "proposal" };
    }
    save(id, () => next);
    if (to === "won" && !l.clientId) return makeClient(id, next.needs.moveIn);
    return null;
  },
  addDeal: async (deal, log) => {
    await latency();
    const name = clean(deal.company);
    if (!name) throw new Error("Enter the company's name.");
    if (name.length > 80) throw new Error("Keep the name under 80 characters.");
    if (deal.stage === "won" || deal.stage === "lost") throw new Error("Add a deal to an open column.");
    const id = freshId("ld");
    const base: StoredLead = {
      activity: [],
      contact: { email: "", name: "", phone: "", role: "" },
      created: TODAY,
      id,
      kind: "company",
      logo: name,
      lostFrom: null,
      lostReason: null,
      name,
      needs: { budget: { max: null, min: null }, kinds: kindsFor(deal.seats), locations: [], moveIn: null, mustHaves: [], teamSize: 1 },
      next: null,
      owner: deal.owner,
      quotes: [],
      since: TODAY,
      source: "phone",
      stage: leadStageOf(deal.stage, { lostFrom: null, stage: "new" }),
      tags: [],
      tasks: [],
      tour: null,
      value: 0,
      website: "",
      ...(deal.stage === "negotiating" && { pipelineStage: "negotiating" as const }),
    };
    const { company: _c, activity: _a, id: _i, stage: _s, since: _d, lostFrom: _f, lostReason: _r, contact: _p, ...fields } = deal;
    const lead = { ...dealFields(base, fields), activity: logged(base, log, []) };
    store.update((all) => [...all, lead]);
    await inboxService.post({ href: `/leads/${id}`, key: `leads:added:${id}`, module: "leads", read: true, text: `You added ${name} as a lead`, workspace: workspaceAt(lead.needs.locations[0] ?? "") });
    return rowOf(lead);
  },
  removeDeal: async (id) => {
    await latency();
    const l = find(id);
    if (l.clientId) throw new Error(`${l.name} is already a client.`);
    if (l.tour) await inboxService.withdraw(`leads:tour:${id}`);
    store.update((all) => all.filter((x) => x.id !== id));
    await inboxService.withdraw(`leads:added:${id}`);
  },
  rememberPipeline: async (left) => {
    await latency();
    const was = pipelinePrefs.read();
    if (left.view !== undefined && left.view !== "board" && left.view !== "table") throw new Error("That view can't be read.");
    pipelinePrefs.write({ filters: left.filters ? checkFilters(left.filters) : was.filters, view: left.view ?? was.view });
  },

  // The list
  saveViews: async (list) => {
    await latency();
    views.write(checkViews(list));
  },
  remember: async (next) => {
    await latency();
    if (!LAYOUTS.has(next.state.layout)) throw new Error("That layout can't be read.");
    memory.write({ state: next.state, viewId: next.viewId });
  },

  // One lead's record
  addActivity: async (id, entry) => {
    await latency();
    const checked = checkEntry(entry);
    save(id, (l) => (l.activity.some((a) => a.id === entry.id) ? l : { ...l, activity: [checked, ...l.activity] }));
  },
  removeActivity: async (id, entryId) => {
    await latency();
    save(id, (l) => ({ ...l, activity: l.activity.filter((a) => a.id !== entryId) }));
  },
  restoreActivity: async (id, entry, index) => {
    await latency();
    save(id, (l) => {
      if (l.activity.some((a) => a.id === entry.id)) return l;
      const at = Math.max(0, Math.min(index, l.activity.length));
      return { ...l, activity: [...l.activity.slice(0, at), entry, ...l.activity.slice(at)] };
    });
  },
  bookTour: async (id, tour) => {
    await latency();
    const l = find(id);
    if (!isOpen(l.stage)) throw new Error(`${l.name} isn't open any more.`);
    const t = cleanTour(tour);
    if (t.date < TODAY) throw new Error("Pick a day from today on.");
    const clash = bookedTours(store.read(), id).find((o) => o.date === t.date && o.location === t.location && o.start < t.end && t.start < o.end);
    if (clash) throw new Error(`${t.location} already has ${clash.label ?? "a tour"} then.`);
    save(id, (x) => ({ ...x, tour: t }));
    await inboxService.post({ href: `/leads/${id}`, icon: "booked", key: `leads:tour:${id}`, module: "leads", read: true, text: `You booked a tour for ${l.name}, ${tourDay(t.date)} at ${hm(t.start)} in ${t.location}`, workspace: workspaceAt(t.location) });
  },
  cancelTour: async (id, tour) => {
    await latency();
    save(id, (l) => (l.tour && l.tour.date === tour.date && l.tour.start === tour.start && l.tour.location === tour.location ? { ...l, tour: null } : l));
    await inboxService.withdraw(`leads:tour:${id}`);
  },
  convert: async (id, lead) => {
    await latency();
    return makeClient(id, lead.needs.moveIn);
  },
  updateQuote: async (id, quoteId, fields) => {
    await latency();
    const l = find(id);
    const q = l.quotes.find((x) => x.id === quoteId);
    if (!q) throw new Error(`That quote isn't one of ${l.name}'s.`);
    if (fields.status !== undefined && !QUOTE_STATUSES.has(fields.status)) throw new Error("That quote status can't be read.");
    checkDate(fields.sent, "sent day");
    const sending = fields.status === "sent" && q.status === "draft";
    const unsending = fields.status === "draft" && q.status !== "draft";
    if (sending && !EMAIL.test(l.contact.email)) throw new Error(`${l.name} has no email to send the quote to.`);
    const viewAt = sending ? new Date(Date.now() + VIEWED_AFTER_MS).toISOString() : undefined;
    save(id, (x) => ({
      ...x,
      quotes: x.quotes.map((y) => {
        if (y.id !== quoteId) return y;
        const { viewAt: _old, ...rest } = y;
        return { ...rest, ...(fields.status && { status: fields.status }), ...("sent" in fields && { sent: fields.sent }), ...(viewAt && { viewAt }) };
      }),
    }));
    if (sending) {
      await inboxService.post({ href: `/leads/${id}?tab=quotes`, icon: "sent", key: `leads:sent:${id}:${quoteId}`, module: "leads", read: true, text: `You sent ${q.number} to ${l.name}, ${euro(q.monthly)} a month`, workspace: workspaceAt(l.needs.locations[0] ?? "") });
      // The contact opens it a little later, unread.
      await inboxService.post({ at: viewAt, href: `/leads/${id}?tab=quotes`, icon: "opened", key: `leads:viewed:${id}:${quoteId}`, module: "leads", text: `opened ${q.number}`, who: l.contact.name || l.name, workspace: workspaceAt(l.needs.locations[0] ?? "") });
    }
    if (unsending) {
      await inboxService.withdraw(`leads:sent:${id}:${quoteId}`);
      await inboxService.withdraw(`leads:viewed:${id}:${quoteId}`);
    }
  },
  addTask: async (id, task) => {
    await latency();
    const text = checkText(task.text, "task");
    if (!text) throw new Error("Say what needs doing.");
    checkDate(task.due, "due date");
    if (task.owner !== undefined) checkOwner(task.owner);
    save(id, (l) => (l.tasks.some((t) => t.id === task.id) ? l : { ...l, tasks: [...l.tasks, { ...task, text }] }));
  },
  updateTask: async (id, taskId, fields) => {
    await latency();
    const l = find(id);
    if (!l.tasks.some((t) => t.id === taskId)) throw new Error("That task was deleted.");
    if (fields.text !== undefined && !checkText(fields.text, "task")) throw new Error("Say what needs doing.");
    if (fields.due !== undefined) checkDate(fields.due, "due date");
    save(id, (x) => ({
      ...x,
      tasks: x.tasks.map((t) => {
        if (t.id !== taskId) return t;
        const next = { ...t, ...(fields.text !== undefined && { text: clean(fields.text) }), ...(fields.due !== undefined && { due: fields.due }) };
        if (fields.done === undefined) return next;
        const { done: _d, ...rest } = next;
        return fields.done ? { ...rest, done: true } : rest;
      }),
    }));
  },
  removeTask: async (id, taskId) => {
    await latency();
    save(id, (l) => ({ ...l, tasks: l.tasks.filter((t) => t.id !== taskId) }));
  },
  restoreTask: async (id, task, index) => {
    await latency();
    save(id, (l) => {
      if (l.tasks.some((t) => t.id === task.id)) return l;
      const at = Math.max(0, Math.min(index, l.tasks.length));
      return { ...l, tasks: [...l.tasks.slice(0, at), task, ...l.tasks.slice(at)] };
    });
  },
  setPanel: async (open) => {
    await latency();
    prefs.write({ panel: open });
  },
};
