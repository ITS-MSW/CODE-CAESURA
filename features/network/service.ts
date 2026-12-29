import type { DataViewState } from "@/components/blocks/data-view";
import { CONTACT_KINDS, type ContactKind, TOUCH_KINDS, type TouchKind } from "@/components/screens/contact-network";
import { authService } from "@/features/auth/service";
import { clientsService } from "@/features/clients/service";
import { inboxService } from "@/features/shell/inbox-service";
import { createMockStore, latency } from "@/lib/mock/store";
import { contactHref } from "./links";
import { LOCATIONS, seedContacts, STAFF, TODAY, YOU } from "./mock-seed";
import type { ContactTouch, NetworkContact, NetworkData, StoredContact } from "./types";

/** One contact as ⌘K finds it. */
export interface NetworkRecord {
  key: string;
  kind: "contact";
  title: string;
  detail: string;
  href: string;
  keywords: string[];
}

/** What the network needs from a backend. Swap `networkService` for a real one. */
export interface NetworkService {
  /** Every contact, the team, the locations, which contacts work at a client and how the list was left. */
  network(): Promise<NetworkData>;
  /** Keeps a new contact. One at a client's company is linked to it by name. Says so in the inbox. A contact just deleted comes back as it was, under its old id (undo). */
  createContact(contact: NetworkContact): Promise<void>;
  /** Takes a contact out of the network. Others who knew them keep the link, so an undo puts it all back. */
  deleteContact(contactId: string): Promise<void>;
  /** Keeps a contact as it now stands: type, location, who knows them, or touches taken back by undo. */
  changeContact(contact: NetworkContact): Promise<void>;
  /** Adds a touch to a contact; whoever logged it now knows them. */
  logTouch(contactId: string, touch: ContactTouch): Promise<void>;
  /** Keeps the list's filters, sort, columns and layout for the next visit. */
  remember(state: DataViewState): Promise<void>;
  /** Every contact for ⌘K. */
  index(): Promise<NetworkRecord[]>;
}

/** Ids the network keeps start with this; the screen is handed a maker of them (`createId`). */
export const CONTACT_ID = "nw-";

const contacts = createMockStore<StoredContact[]>("network-contacts", seedContacts);
const viewState = createMockStore<Partial<DataViewState> | null>("network-view", () => null);

/** Contacts deleted while the app is open, so an undo brings back their link to a client too. */
const deleted = new Map<string, StoredContact>();

const KINDS = new Set(Object.keys(CONTACT_KINDS) as ContactKind[]);
const TOUCHES = new Set(Object.keys(TOUCH_KINDS) as TouchKind[]);
const MAX_NAME = 120;
const MAX_NOTE = 2000;
const isDate = (d: unknown): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`));
const clean = (text: string | undefined) => (text ?? "").trim().replace(/\s+/g, " ");
const same = (a: string, b: string) => clean(a).toLowerCase() === clean(b).toLowerCase();
const you = () => authService.current()?.user.name ?? YOU;

function find(id: string) {
  const found = contacts.read().find((c) => c.id === id);
  if (!found) throw new Error("That contact is no longer in the network.");
  return found;
}

function checkTouch(touch: ContactTouch): ContactTouch {
  if (!TOUCHES.has(touch.kind)) throw new Error("Pick a meeting, call, email or note.");
  if (!isDate(touch.date)) throw new Error("Pick the day you were in touch.");
  if (touch.date > TODAY) throw new Error("A touch can't be in the future.");
  if (!STAFF.includes(touch.by)) throw new Error("Pick someone from the team.");
  const note = clean(touch.note);
  if (note.length > MAX_NOTE) throw new Error(`Keep the note under ${MAX_NOTE} characters.`);
  return { by: touch.by, date: touch.date, id: touch.id, kind: touch.kind, ...(note && { note }) };
}

/** A contact as the screen sent it, checked and tidied; throws with a plain reason. */
function checked(contact: NetworkContact): NetworkContact {
  const name = clean(contact.name);
  const company = clean(contact.company);
  if (!name) throw new Error("Give the contact a name.");
  if (name.length > MAX_NAME || company.length > MAX_NAME) throw new Error(`Keep names under ${MAX_NAME} characters.`);
  if (!company) throw new Error("Say which company they're at.");
  if (!KINDS.has(contact.kind)) throw new Error("Pick broker, landlord, member admin or supplier.");
  if (!LOCATIONS.includes(contact.location)) throw new Error("Pick one of the locations.");
  const email = clean(contact.email);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("That email doesn't look right.");
  const phone = clean(contact.phone);
  const role = clean(contact.role);
  const knownBy = [...new Set(contact.knownBy)];
  if (knownBy.some((n) => !STAFF.includes(n))) throw new Error("Only the team can know a contact.");
  // Someone just deleted still counts, so an undo finds every link to them.
  const ids = new Set([...contacts.read().map((c) => c.id), ...deleted.keys()]);
  const connections = [...new Set(contact.connections ?? [])].filter((id) => id !== contact.id && ids.has(id));
  return {
    company,
    ...(connections.length > 0 && { connections }),
    ...(email && { email }),
    id: contact.id,
    kind: contact.kind,
    knownBy,
    location: contact.location,
    name,
    ...(phone && { phone }),
    ...(role && { role }),
    since: isDate(contact.since) ? contact.since : TODAY,
    touches: contact.touches.map(checkTouch),
  };
}

/** Clients by id, for names, and by name, to link a new contact. */
async function readClients() {
  const { rows } = await clientsService.list();
  return rows;
}

/** A stored contact as the screen shows it: a client's admin under the client's current name. */
const shown = (c: StoredContact, names: Map<string, string>, ids: ReadonlySet<string>): NetworkContact => {
  const { client, ...stored } = c;
  // Someone deleted stays out of the people a contact knows, though the link is kept for an undo.
  const contact = stored.connections ? { ...stored, connections: stored.connections.filter((id) => ids.has(id)) } : stored;
  const name = client ? names.get(client) : undefined;
  return name ? { ...contact, company: name } : contact;
};

export const networkService: NetworkService = {
  async changeContact(contact) {
    await latency();
    const was = find(contact.id);
    const checkedContact = checked(contact);
    // The screen never sees links to someone deleted, so it can't send them back: keep them for an undo.
    const hidden = (was.connections ?? []).filter((id) => deleted.has(id) && !checkedContact.connections?.includes(id));
    const next = hidden.length ? { ...checkedContact, connections: [...(checkedContact.connections ?? []), ...hidden] } : checkedContact;
    // The link to a client stays: the screen can't change the company.
    contacts.update((all) => all.map((c) => (c.id === next.id ? { ...next, ...(was.client && { client: was.client }) } : c)));
  },
  async createContact(contact) {
    await latency();
    if (!contact.id.startsWith(CONTACT_ID)) throw new Error("That contact can't be kept.");
    if (contacts.read().some((c) => c.id === contact.id)) throw new Error("That contact is already in the network.");
    const next = checked(contact);
    const was = deleted.get(contact.id);
    if (was) {
      deleted.delete(contact.id);
      contacts.update((all) => [...all, { ...next, ...(was.client && { client: was.client, company: was.company }) }]);
      return;
    }
    const client = (await readClients()).find((r) => !r.archived && same(r.name, next.company));
    const stored: StoredContact = { ...next, ...(client && { client: client.id, company: client.name }) };
    contacts.update((all) => [...all, stored]);
    void inboxService.post({ href: contactHref(stored.id), icon: "joined", key: `network:contact:${stored.id}`, module: "network", read: true, text: `You added ${stored.name} at ${stored.company}` });
  },
  async deleteContact(contactId) {
    await latency();
    deleted.set(contactId, find(contactId));
    contacts.update((all) => all.filter((c) => c.id !== contactId));
  },
  async index() {
    const names = new Map((await readClients()).map((r) => [r.id, r.name]));
    const all = contacts.read();
    const ids = new Set(all.map((c) => c.id));
    return all.map((stored) => {
      const c = shown(stored, names, ids);
      return {
        detail: [c.company, CONTACT_KINDS[c.kind], c.location].join(" · "),
        href: contactHref(c.id),
        key: `contact:${c.id}`,
        keywords: [c.company, c.role ?? "", c.email ?? "", c.location, CONTACT_KINDS[c.kind], ...c.knownBy, "contact", "network"],
        kind: "contact" as const,
        title: c.name,
      };
    });
  },
  async logTouch(contactId, touch) {
    await latency();
    const was = find(contactId);
    const next = checkTouch(touch);
    if (was.touches.some((t) => t.id === next.id)) throw new Error("That touch is already logged.");
    contacts.update((all) => all.map((c) => (c.id === contactId ? { ...c, knownBy: c.knownBy.includes(next.by) ? c.knownBy : [...c.knownBy, next.by], touches: [next, ...c.touches] } : c)));
  },
  async network() {
    await latency();
    const rows = await readClients();
    const names = new Map(rows.map((r) => [r.id, r.name]));
    const all = contacts.read();
    const ids = new Set(all.map((c) => c.id));
    return {
      companies: rows.filter((r) => !r.archived).map((r) => ({ id: r.id, name: r.name })),
      clients: Object.fromEntries(all.flatMap((c) => (c.client && names.has(c.client) ? [[c.id, c.client]] : []))),
      contacts: all.map((c) => shown(c, names, ids)),
      locations: LOCATIONS,
      state: viewState.read() ?? undefined,
      team: STAFF,
      today: TODAY,
      you: you(),
    };
  },
  async remember(state) {
    viewState.write(state);
  },
};
