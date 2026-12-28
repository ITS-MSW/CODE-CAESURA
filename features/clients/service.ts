import type { DataViewSavedView } from "@/components/blocks/data-view";
import type { ClientRecordActivity, ClientRecordInvoice } from "@/components/screens/client-record";
import { authService } from "@/features/auth/service";
import { inboxService, workspaceAt } from "@/features/shell/inbox-service";
import { createMockStore, latency } from "@/lib/mock/store";
import { addDays, LOCATIONS, PLANS, PRICES, ROLES, STAFF, type StoredActivity, type StoredClient, type StoredContact, type StoredNote, seedClients, TODAY, WIZARD, YOU } from "./mock-seed";
import {
  CLIENT_HEALTH,
  CLIENT_STATUSES,
  type ClientDetail,
  type ClientList,
  type ClientPatch,
  type ClientRecordContact,
  type ClientRecordNote,
  type ClientRecordUpdate,
  type ClientRow,
  type ClientViewMemory,
  type ClientWizardOptions,
  type NewClient,
} from "./types";

/** What the clients area needs from a backend. Swap `clientsService` for a real one. */
export interface ClientsService {
  /** Every client, archived ones included and marked, with saved views and where the list was left. */
  list(): Promise<ClientList>;
  /** One client and its record, or null when there is no such client. */
  get(id: string): Promise<ClientDetail | null>;
  /** What the new-client form offers. */
  wizardOptions(): Promise<ClientWizardOptions>;
  /** Adds a client from the new-client form, and says so in the inbox. */
  create(input: NewClient): Promise<ClientRow>;
  /** Changes one client's details, health, tags, seats, renewal or archive, as the record reports them. */
  update(id: string, fields: ClientRecordUpdate): Promise<ClientRow>;
  /** Sets fields on several clients, each its own, all or none: bulk actions, board moves and their undo. */
  change(changes: { id: string; patch: ClientPatch }[]): Promise<ClientRow[]>;

  // The list
  /** Keeps the full list of saved views. */
  saveViews(views: DataViewSavedView[]): Promise<void>;
  /** Keeps the open view and its filters, sort, columns and layout, for the next visit. */
  remember(memory: ClientViewMemory): Promise<void>;

  // One client's record
  /** Emails the main contact about a late invoice, logs it and says so in the inbox. */
  remind(id: string, invoiceId: string, email: string): Promise<void>;
  /** Hides an attention item ("invoice:<id>", "seats", "renewal"), or shows it again. */
  dismiss(id: string, key: string, dismissed: boolean): Promise<void>;
  /** Invites someone; they accept a little later, in the inbox. */
  invite(id: string, contact: ClientRecordContact): Promise<void>;
  removeContact(id: string, contactId: string): Promise<void>;
  /** Puts a removed contact back where they were, for undo. */
  restoreContact(id: string, contact: ClientRecordContact, index: number): Promise<void>;
  setMainContact(id: string, contactId: string): Promise<void>;
  setContactRole(id: string, contactId: string, role: string): Promise<void>;
  /** Puts held credit toward an invoice; `undoCredit` takes the same amount back. */
  applyCredit(id: string, invoiceId: string, amount: number): Promise<void>;
  undoCredit(id: string, invoiceId: string, amount: number): Promise<void>;
  /** Asks the main contact for a new card, and logs it. */
  requestCard(id: string): Promise<string>;
  addNote(id: string, note: ClientRecordNote): Promise<void>;
  editNote(id: string, noteId: string, text: string): Promise<void>;
  pinNote(id: string, noteId: string, pinned: boolean): Promise<void>;
  deleteNote(id: string, noteId: string): Promise<void>;
  /** Puts a deleted note back where it was, for undo. */
  restoreNote(id: string, note: ClientRecordNote, index: number): Promise<void>;
  /** Whether the record's details panel opens beside it. */
  setPanel(open: boolean): Promise<void>;
}

const store = createMockStore<StoredClient[]>("clients", seedClients);
const views = createMockStore<DataViewSavedView[]>("client-views", seedViews);
const memory = createMockStore<ClientViewMemory | null>("client-view", () => null);
const prefs = createMockStore<{ panel: boolean }>("client-prefs", () => ({ panel: true }));

/** Views a fresh workspace starts with: who needs attention, what renews soon, and health as a board. */
function seedViews(): DataViewSavedView[] {
  const base = { density: "roomy", filters: {}, group: null, hidden: ["contact"], layout: "table", order: [], sort: [] } satisfies DataViewSavedView["state"];
  return [
    { id: "attention", name: "Needs attention", state: { ...base, filters: { health: { type: "select", values: ["At risk", "Watch"] } }, sort: [{ dir: "desc", id: "outstanding" }] } },
    { id: "renewing", name: "Renewing by March", state: { ...base, filters: { renews: { from: null, to: "2027-03-31", type: "range" } }, group: "owner", sort: [{ dir: "asc", id: "renews" }] } },
    { id: "health-board", name: "Health board", state: { ...base, group: "health", layout: "board" } },
  ];
}

const MAX_TAGS = 12;
const MAX_VIEWS = 20;
const MAX_PINS = 20;
const MAX_SEATS = 500;
/** How long after an invite the mock's contact accepts it. */
const ACCEPTS_AFTER_MS = 90_000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const WEB = /^(?=.{3,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/i;
const DAY = 86_400_000;
const LAYOUTS = new Set(["table", "list", "board"]);

const euro = (n: number) => new Intl.NumberFormat("en-IE", { currency: "EUR", maximumFractionDigits: 0, style: "currency" }).format(n);
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
const daysBetween = (from: string, to: string) => Math.round((ms(to) - ms(from)) / DAY);
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
const freshId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
/** Who is signed in, the way a backend would know the author of a change. */
const author = () => authService.current()?.user.name ?? YOU;
const clean = (text: string) => text.trim().replace(/\s+/g, " ");

function find(id: string): StoredClient {
  const found = store.read().find((c) => c.id === id);
  if (!found) throw new Error("That client no longer exists.");
  return found;
}

function save(id: string, change: (c: StoredClient) => StoredClient): StoredClient {
  find(id);
  let next: StoredClient | undefined;
  store.update((all) =>
    all.map((c) => {
      if (c.id !== id) return c;
      next = change(c);
      return next;
    }),
  );
  return next as StoredClient;
}

function cleanTags(tags: string[]): string[] {
  const out: string[] = [];
  for (const raw of tags) {
    const tag = clean(raw);
    if (!tag) continue;
    if (tag.length > 24) throw new Error(`Keep tags under 24 characters: “${tag.slice(0, 24)}…”`);
    if (!out.some((t) => t.toLowerCase() === tag.toLowerCase())) out.push(tag);
  }
  if (out.length > MAX_TAGS) throw new Error(`A client can have up to ${MAX_TAGS} tags.`);
  return out;
}

const checkOwner = (owner: string) => {
  if (!STAFF.includes(owner)) throw new Error("Pick an owner from the team.");
};
const checkLocation = (location: string) => {
  if (!LOCATIONS.includes(location)) throw new Error("Pick one of the locations.");
};

/** An invoice as the record shows it: late once its due date has passed. */
function invoiceOf(inv: StoredClient["invoices"][number]): ClientRecordInvoice {
  const overdue = inv.status === "open" && inv.due < TODAY;
  return {
    amount: inv.amount,
    due: inv.due,
    id: inv.id,
    issued: inv.issued,
    number: inv.number,
    status: overdue ? "late" : inv.status,
    ...(overdue && { daysLate: daysBetween(inv.due, TODAY) }),
    ...(inv.reminded && { reminded: true }),
    ...(inv.credited && { credited: inv.credited }),
  };
}

const owing = (c: StoredClient) => c.invoices.filter((i) => i.status === "open").reduce((n, i) => n + Math.max(0, i.amount - (i.credited ?? 0)), 0);

/** A contact as the record shows it, without when the invite went out. */
const shownContact = ({ email, id, invited, main, name, role }: StoredContact): ClientRecordContact => ({ email, id, name, role, ...(main && { main }), ...(invited && { invited }) });

/** Invites count as accepted a little after they went out, the way the inbox tells it. */
const settled = (contact: StoredContact): StoredContact => {
  if (!contact.invited || !contact.invitedAt || Date.now() - Date.parse(contact.invitedAt) < ACCEPTS_AFTER_MS) return contact;
  return { ...shownContact(contact), invited: false };
};

function rowOf(c: StoredClient): ClientRow {
  const main = c.contacts.find((x) => x.main) ?? c.contacts[0];
  return {
    archived: c.archived,
    autoRenew: c.autoRenew,
    health: c.health,
    id: c.id,
    late: c.invoices.filter((i) => i.status === "open" && i.due < TODAY).length,
    location: c.location,
    logo: c.logo,
    mrr: c.mrr,
    name: c.name,
    outstanding: owing(c),
    owner: c.owner,
    plan: c.plan,
    renews: c.renews,
    seats: c.seats,
    status: c.status,
    tags: c.tags,
    ...(main && { contact: { email: main.email, name: main.name } }),
    ...(c.memberId && { memberId: c.memberId }),
  };
}

/** A day as the record heads it: Today, Yesterday, Dec 21, or with the year when it isn't this one. */
const startOfDay = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
function dayLabel(time: string) {
  const then = new Date(time);
  const now = new Date();
  const ago = Math.round((startOfDay(now) - startOfDay(then)) / DAY);
  if (ago === 0) return "Today";
  if (ago === 1) return "Yesterday";
  return then.toLocaleDateString("en-US", { day: "numeric", month: "short", ...(then.getFullYear() !== now.getFullYear() && { year: "numeric" }) });
}
const clock = (time: string) => new Date(time).toLocaleTimeString("en-GB", { hour: "2-digit", hour12: false, minute: "2-digit" });
/** What the signed-in person did reads as "You", the way the record logs it. */
const whoOf = (who: string | undefined, me: string) => (who && who === me ? "You" : who);

function activityOf(a: StoredActivity, me: string): ClientRecordActivity {
  const who = whoOf(a.who, me);
  return { day: dayLabel(a.at), id: a.id, kind: a.kind, text: a.text, time: clock(a.at), ...(who && { who }) };
}
function noteOf(n: StoredNote): ClientRecordNote {
  const fresh = Date.now() - Date.parse(n.at) < 60_000;
  return { author: n.author, id: n.id, text: n.text, when: fresh ? "Just now" : dayLabel(n.at), ...(n.pinned && { pinned: true }), ...(n.edited && { edited: true }) };
}
const sinceLabel = (ym: string) => new Date(`${ym}-01T12:00:00Z`).toLocaleDateString("en-US", { month: "short", timeZone: "UTC", year: "numeric" });

function log(c: StoredClient, entry: Omit<StoredActivity, "id" | "at"> & { id?: string }): StoredClient {
  return { ...c, activity: [{ at: new Date().toISOString(), id: entry.id ?? freshId("a"), kind: entry.kind, text: entry.text, ...(entry.who && { who: entry.who }) }, ...c.activity] };
}

/** Tags in use across clients, most used first. */
function tagsInUse(all: StoredClient[]) {
  const counts = new Map<string, number>();
  for (const c of all) for (const t of c.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts].toSorted((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([t]) => t);
}

/** Seat price on a plan, or what the client pays a seat now when the plan has none. */
const perSeat = (c: StoredClient, plan: string) => PRICES[plan] ?? (c.seats.total ? c.mrr / c.seats.total : 0);

function checkViews(list: DataViewSavedView[]): DataViewSavedView[] {
  if (list.length > MAX_VIEWS) throw new Error(`Keep up to ${MAX_VIEWS} views. Remove one first.`);
  const names = new Set<string>();
  const ids = new Set<string>();
  return list.map((v) => {
    const name = clean(v.name);
    if (!name) throw new Error("Give the view a name.");
    if (name.length > 40) throw new Error("Keep view names under 40 characters.");
    if (!/^[\w-]{1,40}$/.test(v.id) || v.id === "all") throw new Error("That view has no usable id.");
    if (ids.has(v.id)) throw new Error("That view is already saved.");
    if (names.has(name.toLowerCase())) throw new Error(`There is already a view called “${name}”.`);
    if (!LAYOUTS.has(v.state.layout)) throw new Error("That view's layout can't be read.");
    ids.add(v.id);
    names.add(name.toLowerCase());
    return { id: v.id, name, state: v.state };
  });
}

/** Validates and applies one patch, as `change` and board moves send it. */
function patched(c: StoredClient, patch: ClientPatch): StoredClient {
  if (patch.owner !== undefined) checkOwner(patch.owner);
  if (patch.location !== undefined) checkLocation(patch.location);
  if (patch.health !== undefined && !CLIENT_HEALTH.includes(patch.health)) throw new Error("Pick a health.");
  if (patch.status !== undefined && !(CLIENT_STATUSES as readonly string[]).includes(patch.status)) throw new Error("Pick a status.");
  return {
    ...c,
    archived: patch.archived ?? c.archived,
    health: patch.health ?? c.health,
    location: patch.location ?? c.location,
    owner: patch.owner ?? c.owner,
    status: patch.status ?? c.status,
    tags: patch.tags ? cleanTags(patch.tags) : c.tags,
  };
}

export const clientsService: ClientsService = {
  list: async () => {
    await latency();
    const all = store.read();
    return {
      currency: "EUR",
      locations: LOCATIONS,
      memory: memory.read(),
      plans: PLANS,
      rows: all.map(rowOf).toSorted(byName),
      staff: STAFF,
      tags: tagsInUse(all),
      today: TODAY,
      views: views.read(),
      you: author(),
    };
  },
  get: async (id) => {
    await latency();
    const all = store.read();
    const found = all.find((c) => c.id === id);
    if (!found) return null;
    // Settle invites that have been accepted since, so the record shows them signed in.
    const c = found.contacts.some((x) => x.invited) ? save(id, (x) => ({ ...x, contacts: x.contacts.map(settled) })) : found;
    // Neighbours among the clients the list shows with it: archived ones step through archived ones.
    const peers = all.filter((x) => x.archived === c.archived).toSorted(byName);
    const i = peers.findIndex((x) => x.id === id);
    const prev = peers[i - 1];
    const next = peers[i + 1];
    const me = author();
    return {
      billed: c.invoices.filter((inv) => inv.billed).map((inv) => inv.id),
      client: rowOf(c),
      next: next && { id: next.id, name: next.name },
      prev: prev && { id: prev.id, name: prev.name },
      record: {
        activity: c.activity.map((a) => activityOf(a, me)),
        archived: c.archived,
        contacts: c.contacts.map(shownContact),
        credit: c.credit,
        currency: "EUR",
        details: { address: c.address, email: c.email, legalName: c.legalName, location: c.location, owner: c.owner, phone: c.phone, plan: c.plan, since: sinceLabel(c.since), vat: c.vat, website: c.website },
        dismissedAttention: c.dismissed,
        health: c.health,
        initialPanel: prefs.read().panel,
        invoices: c.invoices.map(invoiceOf),
        locations: LOCATIONS,
        logo: c.logo,
        me,
        mrr: c.mrr,
        mrrTrend: c.mrrTrend,
        name: c.name,
        notes: c.notes.map(noteOf),
        owners: STAFF,
        paymentMethod: c.paymentMethod,
        payments: c.payments,
        plans: PLANS,
        renewal: { autoRenew: c.autoRenew, date: c.renews, daysLeft: daysBetween(TODAY, c.renews) },
        roles: ROLES,
        seats: c.seats,
        tags: c.tags,
      },
    };
  },
  wizardOptions: async () => {
    await latency();
    return { ...WIZARD, tags: [...new Set([...tagsInUse(store.read()), ...(WIZARD.tags ?? [])])].slice(0, 10) };
  },
  create: async (input) => {
    await latency();
    const name = clean(input.name);
    if (!name) throw new Error("Enter the company's name.");
    if (name.length > 80) throw new Error("Keep the name under 80 characters.");
    const twin = store.read().find((c) => c.name.toLowerCase() === name.toLowerCase());
    if (twin) throw new Error(`${twin.name} is already a client.`);
    const location = WIZARD.locations.find((l) => l.id === input.locationId)?.name;
    if (!location) throw new Error("Pick a location.");
    if (!PLANS.includes(input.plan)) throw new Error("Pick a plan.");
    checkOwner(input.owner);
    if (!Number.isInteger(input.seats) || input.seats < 1 || input.seats > MAX_SEATS) throw new Error(`Seats run from 1 to ${MAX_SEATS}.`);
    if (input.website && !WEB.test(input.website)) throw new Error("That website doesn't look right.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.start) || input.start < TODAY) throw new Error("Pick a start date from today on.");
    const cycle = input.billing === "yearly" ? 1 - 0.1 : input.billing === "quarterly" ? 1 - 0.03 : 1;
    const mrr = Math.round(input.monthly * cycle);
    const stars = input.health;
    const health = stars === 0 || stars >= 4 ? "healthy" : stars === 3 ? "watch" : "at-risk";
    const id = freshId("c");
    const me = author();
    // The first invoice waits as a draft for the start date, with the deposit on it.
    const first = mrr + Math.max(0, input.deposit);
    const client: StoredClient = {
      activity: [{ at: new Date().toISOString(), id: freshId("a"), kind: "note", text: `Added at ${location} on ${input.plan.toLowerCase()}`, who: me }],
      address: [clean(input.address), clean(input.city)].filter(Boolean).join(", "),
      archived: false,
      autoRenew: input.autoRenew,
      contacts: [],
      credit: 0,
      dismissed: [],
      email: input.website ? `hello@${input.website}` : "",
      health,
      id,
      invoices: first > 0 ? [{ amount: first, due: addDays(input.start, 14), id: `d-${id}`, issued: input.start, number: "Draft", status: "draft" }] : [],
      legalName: name,
      location,
      logo: input.logo || name,
      mrr,
      mrrTrend: [mrr],
      name,
      notes: [],
      owner: input.owner,
      paymentMethod: null,
      payments: [],
      phone: "",
      plan: input.plan,
      renews: input.end,
      seats: { total: input.seats, used: 0 },
      since: input.start.slice(0, 7),
      status: "Onboarding",
      tags: cleanTags(input.tags),
      vat: input.vat,
      website: input.website,
    };
    store.update((all) => [...all, client]);
    await inboxService.post({ href: `/clients/${id}`, icon: "joined", key: `clients:added:${id}`, module: "clients", read: true, text: `You added ${name} as a client`, workspace: workspaceAt(location) });
    return rowOf(client);
  },
  update: async (id, fields) => {
    await latency();
    const c = find(id);
    const next = { ...c };
    if (fields.owner !== undefined) {
      checkOwner(fields.owner);
      next.owner = fields.owner;
    }
    if (fields.location !== undefined) {
      checkLocation(fields.location);
      next.location = fields.location;
    }
    if (fields.health !== undefined) {
      if (!CLIENT_HEALTH.includes(fields.health)) throw new Error("Pick a health.");
      next.health = fields.health;
    }
    if (fields.tags !== undefined) next.tags = cleanTags(fields.tags);
    if (fields.autoRenew !== undefined) next.autoRenew = fields.autoRenew;
    if (fields.archived !== undefined) next.archived = fields.archived;
    for (const key of ["legalName", "phone", "address", "vat"] as const) {
      const value = fields[key];
      if (value === undefined) continue;
      if (value.length > 200) throw new Error("Keep it under 200 characters.");
      next[key] = value.trim();
    }
    if (fields.legalName !== undefined && !next.legalName) throw new Error("A client needs a legal name.");
    if (fields.email !== undefined) {
      const email = fields.email.trim().toLowerCase();
      if (email && !EMAIL.test(email)) throw new Error("Enter a valid email address.");
      next.email = email;
    }
    if (fields.website !== undefined) {
      const site = fields.website.trim().replace(/^[a-z]+:\/\//i, "").replace(/\/.*$/, "").toLowerCase();
      if (site && !WEB.test(site)) throw new Error("That website doesn't look right.");
      next.website = site;
    }
    // A new plan or seat count reprices from the next invoice.
    if (fields.plan !== undefined) {
      if (!PLANS.includes(fields.plan)) throw new Error("Pick a plan.");
      next.plan = fields.plan;
      next.mrr = Math.round(perSeat(c, fields.plan) * next.seats.total);
    }
    if (fields.seats !== undefined) {
      if (!Number.isInteger(fields.seats) || fields.seats < 1 || fields.seats > MAX_SEATS) throw new Error(`Seats run from 1 to ${MAX_SEATS}.`);
      next.mrr = Math.round(perSeat(next, next.plan) * fields.seats);
      next.seats = { ...next.seats, total: fields.seats };
    }
    if (next.mrr !== c.mrr) next.mrrTrend = [...c.mrrTrend.slice(-5), next.mrr];
    return rowOf(save(id, () => next));
  },
  change: async (changes) => {
    await latency();
    // Check every patch before keeping any, so a bulk action lands whole or not at all.
    const all = store.read();
    const missing = changes.filter((ch) => !all.some((c) => c.id === ch.id));
    if (missing.length) throw new Error(missing.length === 1 ? "That client no longer exists." : `${missing.length} of those clients no longer exist.`);
    const byId = new Map(changes.map((ch) => [ch.id, ch.patch]));
    const next = all.map((c) => {
      const patch = byId.get(c.id);
      return patch ? patched(c, patch) : c;
    });
    store.write(next);
    return next.filter((c) => byId.has(c.id)).map(rowOf);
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

  // One client's record
  remind: async (id, invoiceId, email) => {
    await latency();
    const c = find(id);
    const inv = c.invoices.find((i) => i.id === invoiceId);
    if (!inv) throw new Error(`That invoice isn't one of ${c.name}'s.`);
    if (inv.status !== "open" || inv.due >= TODAY) throw new Error(`${inv.number} isn't late.`);
    if (inv.reminded) throw new Error(`A reminder for ${inv.number} already went out.`);
    const to = email.trim().toLowerCase();
    if (!EMAIL.test(to)) throw new Error("That contact has no valid email address.");
    save(id, (x) => log({ ...x, invoices: x.invoices.map((i) => (i.id === invoiceId ? { ...i, reminded: true } : i)) }, { kind: "email", text: `Reminder for ${inv.number} sent to ${to}`, who: author() }));
    await inboxService.post({ href: `/clients/${id}?tab=billing`, icon: "sent", key: `clients:reminded:${id}:${invoiceId}`, module: "clients", read: true, text: `You reminded ${c.name} about ${inv.number}`, workspace: workspaceAt(c.location) });
  },
  dismiss: async (id, key, dismissed) => {
    await latency();
    if (!/^(invoice:.+|seats|renewal)$/.test(key)) throw new Error("That can't be hidden.");
    save(id, (c) => ({ ...c, dismissed: dismissed ? [...new Set([...c.dismissed, key])] : c.dismissed.filter((k) => k !== key) }));
  },
  invite: async (id, contact) => {
    await latency();
    const c = find(id);
    const name = clean(contact.name);
    const email = contact.email.trim().toLowerCase();
    if (name.length < 2) throw new Error("Enter who you're inviting.");
    if (!EMAIL.test(email)) throw new Error("Enter a valid email address.");
    if (c.contacts.some((x) => x.email.toLowerCase() === email)) throw new Error(`${email} is already on ${c.name}.`);
    if (c.contacts.some((x) => x.id === contact.id)) throw new Error("That person is already invited.");
    if (!ROLES.includes(contact.role)) throw new Error("Pick a role.");
    const invited: StoredContact = { email, id: contact.id, invited: true, invitedAt: new Date().toISOString(), main: c.contacts.length === 0, name, role: contact.role };
    save(id, (x) => log({ ...x, contacts: [...x.contacts, invited] }, { kind: "email", text: `Invited ${name} (${email})`, who: author() }));
    await inboxService.post({ at: new Date(Date.now() + ACCEPTS_AFTER_MS).toISOString(), href: `/clients/${id}?tab=people`, icon: "joined", key: `clients:accepted:${id}:${contact.id}`, module: "clients", text: `accepted the invite to ${c.name}`, who: name, workspace: workspaceAt(c.location) });
  },
  removeContact: async (id, contactId) => {
    await latency();
    const c = find(id);
    const gone = c.contacts.find((x) => x.id === contactId);
    if (!gone) throw new Error("That person was already removed.");
    // The record moves the star to the next person and says so with its own call.
    save(id, (x) => ({ ...x, contacts: x.contacts.filter((p) => p.id !== contactId) }));
    if (gone.invited) await inboxService.withdraw(`clients:accepted:${id}:${contactId}`);
  },
  restoreContact: async (id, contact, index) => {
    await latency();
    const c = find(id);
    if (c.contacts.some((x) => x.id === contact.id || x.email.toLowerCase() === contact.email.toLowerCase())) throw new Error(`${contact.name} is already on ${c.name}.`);
    const back: StoredContact = { email: contact.email, id: contact.id, name: contact.name, role: contact.role, ...(contact.main && { main: true }), ...(contact.invited && { invited: true, invitedAt: new Date().toISOString() }) };
    save(id, (x) => {
      const others = back.main ? x.contacts.map((p) => ({ ...p, main: false })) : x.contacts;
      const at = Math.max(0, Math.min(index, others.length));
      return { ...x, contacts: [...others.slice(0, at), back, ...others.slice(at)] };
    });
  },
  setMainContact: async (id, contactId) => {
    await latency();
    const c = find(id);
    if (!c.contacts.some((x) => x.id === contactId)) throw new Error(`That person doesn't work at ${c.name}.`);
    save(id, (x) => ({ ...x, contacts: x.contacts.map((p) => ({ ...p, main: p.id === contactId })) }));
  },
  setContactRole: async (id, contactId, role) => {
    await latency();
    const c = find(id);
    if (!ROLES.includes(role)) throw new Error("Pick a role.");
    if (!c.contacts.some((x) => x.id === contactId)) throw new Error(`That person doesn't work at ${c.name}.`);
    save(id, (x) => ({ ...x, contacts: x.contacts.map((p) => (p.id === contactId ? { ...p, role } : p)) }));
  },
  applyCredit: async (id, invoiceId, amount) => {
    await latency();
    const c = find(id);
    const inv = c.invoices.find((i) => i.id === invoiceId);
    if (!inv || inv.status !== "open") throw new Error("Credit goes toward an unpaid invoice.");
    const left = inv.amount - (inv.credited ?? 0);
    if (!(amount > 0) || amount > c.credit + 0.005 || amount > left + 0.005) throw new Error(`${c.name} doesn't hold that much credit.`);
    const credited = (inv.credited ?? 0) + amount;
    save(id, (x) =>
      log(
        { ...x, credit: x.credit - amount, invoices: x.invoices.map((i) => (i.id === invoiceId ? { ...i, credited, status: credited >= i.amount ? "paid" : "open" } : i)) },
        { id: `credit-${invoiceId}-${Date.now().toString(36)}`, kind: "invoice", text: `${euro(amount)} credit put toward ${inv.number}`, who: author() },
      ),
    );
  },
  undoCredit: async (id, invoiceId, amount) => {
    await latency();
    const c = find(id);
    const inv = c.invoices.find((i) => i.id === invoiceId);
    if (!inv || !(inv.credited && inv.credited >= amount - 0.005)) throw new Error("That credit was already taken back.");
    const credited = inv.credited - amount;
    // The latest log line about this credit goes with it.
    const line = c.activity.find((a) => a.id.startsWith(`credit-${invoiceId}-`));
    save(id, (x) => ({
      ...x,
      activity: x.activity.filter((a) => a.id !== line?.id),
      credit: x.credit + amount,
      invoices: x.invoices.map((i) => (i.id === invoiceId ? { ...i, credited: credited > 0.005 ? credited : undefined, status: "open" } : i)),
    }));
  },
  requestCard: async (id) => {
    await latency();
    const c = find(id);
    const main = c.contacts.find((x) => x.main) ?? c.contacts[0];
    if (!main) throw new Error(`${c.name} has no one to ask yet. Invite someone first.`);
    save(id, (x) => log(x, { kind: "email", text: `Asked ${main.email} for a new card`, who: author() }));
    return main.email;
  },
  addNote: async (id, note) => {
    await latency();
    const c = find(id);
    const text = note.text.trim();
    if (!text) throw new Error("Write something in the note.");
    if (text.length > 2000) throw new Error("Keep notes under 2,000 characters.");
    if (c.notes.some((n) => n.id === note.id)) throw new Error("That note is already saved.");
    const kept: StoredNote = { at: new Date().toISOString(), author: author(), id: note.id, text };
    save(id, (x) => log({ ...x, notes: [kept, ...x.notes] }, { id: `a-${note.id}`, kind: "note", text, who: kept.author }));
  },
  editNote: async (id, noteId, text) => {
    await latency();
    const body = text.trim();
    if (!body) throw new Error("A note can't be empty.");
    if (body.length > 2000) throw new Error("Keep notes under 2,000 characters.");
    if (!find(id).notes.some((n) => n.id === noteId)) throw new Error("That note was deleted.");
    save(id, (x) => ({
      ...x,
      activity: x.activity.map((a) => (a.id === `a-${noteId}` ? { ...a, text: body } : a)),
      notes: x.notes.map((n) => (n.id === noteId ? { ...n, edited: true, text: body } : n)),
    }));
  },
  pinNote: async (id, noteId, pinned) => {
    await latency();
    const c = find(id);
    if (!c.notes.some((n) => n.id === noteId)) throw new Error("That note was deleted.");
    if (pinned && c.notes.filter((n) => n.pinned).length >= MAX_PINS) throw new Error(`Pin up to ${MAX_PINS} notes.`);
    save(id, (x) => ({ ...x, notes: x.notes.map((n) => (n.id === noteId ? { ...n, pinned } : n)) }));
  },
  deleteNote: async (id, noteId) => {
    await latency();
    if (!find(id).notes.some((n) => n.id === noteId)) throw new Error("That note was already deleted.");
    save(id, (x) => {
      const gone = x.notes.filter((n) => n.id === noteId);
      return { ...x, activity: x.activity.filter((a) => a.id !== `a-${noteId}`), binned: [...gone, ...(x.binned ?? [])].slice(0, 20), notes: x.notes.filter((n) => n.id !== noteId) };
    });
  },
  restoreNote: async (id, note, index) => {
    await latency();
    const c = find(id);
    if (c.notes.some((n) => n.id === note.id)) throw new Error("That note is already back.");
    // A note keeps its first time when it comes back, so it lands where it was in the activity too.
    const was = c.binned?.find((n) => n.id === note.id);
    const kept: StoredNote = { at: was?.at ?? new Date().toISOString(), author: was?.author ?? note.author, id: note.id, text: note.text, ...(note.pinned && { pinned: true }), ...(note.edited && { edited: true }) };
    save(id, (x) => {
      const at = Math.max(0, Math.min(index, x.notes.length));
      const activity = [...x.activity, { at: kept.at, id: `a-${note.id}`, kind: "note" as const, text: note.text, who: note.author }].toSorted((a, b) => b.at.localeCompare(a.at));
      return { ...x, activity, binned: x.binned?.filter((n) => n.id !== note.id), notes: [...x.notes.slice(0, at), kept, ...x.notes.slice(at)] };
    });
  },
  setPanel: async (open) => {
    await latency();
    prefs.write({ panel: open });
  },
};
