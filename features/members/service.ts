import { memberDirectory as demo } from "@/demo/screens/member-directory";
import { authService } from "@/features/auth/service";
import { inboxService, workspaceAt } from "@/features/shell/inbox-service";
import { createMockStore, latency } from "@/lib/mock/store";
import { buildProfile, seedContact } from "./mock-profile";
import {
  type InviteInput,
  type InviteOptions,
  type Member,
  type MemberContact,
  type MemberDetail,
  type MemberList,
  type MemberPatch,
  type MemberProfileData,
  PLANS,
  type Plan,
  type ResizeOffer,
  type SavedView,
} from "./types";

/** What the members area needs from a backend. Swap `membersService` for a real one. */
export interface MembersService {
  /** Every member company, with the staff who can own them. */
  list(): Promise<MemberList>;
  /** One member and its profile, or null when there is no such member. */
  get(id: string): Promise<MemberDetail | null>;
  /** Changes the owner, tags or plan. A new plan reprices every paid seat. */
  update(id: string, patch: MemberPatch): Promise<Member>;
  /** Takes a member out of the directory, and says so in the inbox. `restore` brings it back with its profile and takes that back, for undo. */
  remove(id: string): Promise<void>;
  restore(id: string): Promise<Member>;
  /** A removed member that can still be brought back, or null. */
  findRemoved(id: string): Promise<Member | null>;
  /** Adds a company on a trial, with no one moved in yet. Its contact's acceptance arrives in the inbox a little later. */
  invite(input: InviteInput): Promise<Member>;
  /** The choices the invite form offers. */
  inviteOptions(): Promise<InviteOptions>;

  // The directory
  /** Gives several members the same owner, all or none. */
  reassign(ids: string[], owner: string): Promise<void>;
  /** Sets each member's full tag list, all or none. */
  retag(changes: { id: string; tags: string[] }[]): Promise<void>;
  /** Keeps the directory's current filters under a name. */
  saveView(view: SavedView): Promise<SavedView>;
  removeView(id: string): Promise<void>;

  // One member's profile
  /** Pauses a person's badge, or turns it back on. */
  setBadge(id: string, person: string, active: boolean): Promise<void>;
  /** Makes one of the member's people the main contact. */
  setMainContact(id: string, person: string): Promise<void>;
  /** Adds a note to the activity, under the id the profile gave it. */
  addNote(id: string, note: { id: string; text: string }): Promise<void>;
  /** Pins a note to the top of the activity, or unpins it. */
  pinNote(id: string, entryId: string, pinned: boolean): Promise<void>;
  /** Emails the contact about a late invoice, and logs it. */
  sendReminder(id: string, invoiceId: string, email: string): Promise<void>;
  /** Emails the contact a link to update an expired card, and logs it. */
  sendCardLink(id: string, email: string): Promise<void>;
  /** Takes back the latest card link. */
  undoCardLink(id: string): Promise<void>;
  /** Ticks a renewal signal's next step off, or opens it again, by the signal's label. */
  setSignalDone(id: string, signal: string, done: boolean): Promise<void>;
  /** Sets the desk count offered at renewal, or clears it. */
  setResizeOffer(id: string, offer: ResizeOffer | null): Promise<void>;
}

type StoredMember = Member & { contact: MemberContact };

/** What staff did on a profile, kept apart from the member record a backend would join it to. */
interface ProfileRecord {
  /** Who the member signs and pays through now, when it changed. */
  mainContact?: string;
  pausedBadges: string[];
  /** Notes, reminders and card links, oldest first. `at` is an ISO time; `who` is the person signed in when it was made. */
  log: { id: string; kind: "note" | "email"; text: string; at: string; who?: string; card?: boolean; invoice?: string }[];
  pinned: string[];
  doneSignals: string[];
  offer: ResizeOffer | null;
}

const PRICES: { [P in Plan]: number } = { "Dedicated desk": 320, "Hot desk": 200, "Private office": 350, "Virtual office": 150 };
const LOCATIONS = [...new Set(demo.members.map((m) => m.location))];
const MAX_TAGS = 12;
/** How long after an invite the mock's contact accepts it. */
const ACCEPTS_AFTER_MS = 90_000;

const store = createMockStore<StoredMember[]>("members", () => demo.members.map((m) => ({ ...m, contact: seedContact(m) })));
const views = createMockStore<SavedView[]>("member-views", () => []);
const profiles = createMockStore<Record<string, ProfileRecord>>("member-profiles", () => ({}));
const FACETS = ["location", "plan", "status", "owner", "tags"] as const;
const MAX_VIEWS = 20;
/** Removed members, with what staff did on their profile, so undo brings back everything. */
const removed = createMockStore<Record<string, { member: StoredMember; profile?: ProfileRecord }>>("members-removed", () => ({}));
const NO_RECORD: ProfileRecord = { doneSignals: [], log: [], offer: null, pausedBadges: [], pinned: [] };

function strip(record: StoredMember): Member {
  const { contact, ...member } = record;
  void contact;
  return member;
}
const byName = (a: Member, b: Member) => a.name.localeCompare(b.name);
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const isPlan = (p: string): p is Plan => (PLANS as readonly string[]).includes(p);

function find(id: string): StoredMember {
  const found = store.read().find((m) => m.id === id);
  if (!found) throw new Error("That member no longer exists.");
  return found;
}

function cleanTags(tags: string[]): string[] {
  const out: string[] = [];
  for (const raw of tags) {
    const tag = raw.trim().replace(/\s+/g, " ");
    if (!tag) continue;
    if (tag.length > 24) throw new Error(`Keep tags under 24 characters: “${tag.slice(0, 24)}…”`);
    if (!out.some((t) => t.toLowerCase() === tag.toLowerCase())) out.push(tag);
  }
  if (out.length > MAX_TAGS) throw new Error(`A member can have up to ${MAX_TAGS} tags.`);
  return out;
}

function changeProfile(id: string, change: (record: ProfileRecord) => ProfileRecord) {
  profiles.update((all) => ({ ...all, [id]: change(all[id] ?? NO_RECORD) }));
}

/** When a log entry happened, the way the profile words its own. */
function when(at: string) {
  const then = new Date(at);
  const ago = Date.now() - then.getTime();
  if (ago < 60_000) return "Just now";
  if (then.toDateString() === new Date().toDateString()) return "Today";
  return then.toLocaleDateString("en-US", { day: "numeric", month: "short" });
}

/** The invoice a logged reminder was about; entries kept before `invoice` was stored carry it in their id. */
function remindedInvoice(entry: ProfileRecord["log"][number]): string[] {
  const invoice = entry.invoice ?? /^rem-(.+)-[a-z0-9]+$/.exec(entry.id)?.[1];
  return invoice ? [invoice] : [];
}

/** Who is signed in, the way a backend would know the author of a change. */
const author = () => authService.current()?.user.name;

/** The profile built from the member record, with what staff did on it on top, so it opens as it was left. */
function profileOf(record: StoredMember): MemberProfileData {
  const built = buildProfile(strip(record), record.contact, demo.staff, demo.today, PRICES);
  const saved = profiles.read()[record.id] ?? NO_RECORD;
  const me = author();
  const main = saved.mainContact && built.people.find((p) => p.name === saved.mainContact);
  const logged = saved.log.toReversed().map(({ id, kind, text, at, who }) => ({ id, kind, text, when: when(at), ...(who && { who: who === me ? "You" : who }) }));
  const reminded = new Set(saved.log.flatMap(remindedInvoice));
  return {
    ...built,
    activity: [...logged, ...built.activity].map((a) => (saved.pinned.includes(a.id ?? "") ? { ...a, pinned: true } : a)),
    cardLinkSent: saved.log.some((e) => e.card),
    contact: main ? { email: emailFor(main.name, record.contact.email), name: main.name, role: main.role } : built.contact,
    invoices: built.invoices.map((i) => (reminded.has(i.id) ? { ...i, reminded: true } : i)),
    people: built.people.map((p) => (saved.pausedBadges.includes(p.name) ? { ...p, active: false } : p)),
    resizeOffer: saved.offer,
    signals: built.signals.map((sig) => (saved.doneSignals.includes(sig.label) ? { ...sig, done: true } : sig)),
  };
}

/** A colleague's address on the domain the member's contact already uses. */
function emailFor(name: string, sample: string) {
  const local = name.split(" ")[0]?.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "") || "contact";
  return `${local}@${sample.split("@")[1] ?? "member.com"}`;
}

function person(record: StoredMember, name: string) {
  const found = profileOf(record).people.find((p) => p.name === name);
  if (!found) throw new Error(`${name} doesn't work at ${record.name}.`);
  return found;
}

function checkView(view: SavedView, others: SavedView[]): SavedView {
  const name = view.name.trim().replace(/\s+/g, " ");
  if (!name) throw new Error("Give the view a name.");
  if (name.length > 40) throw new Error("Keep view names under 40 characters.");
  if (!/^[\w-]{1,40}$/.test(view.id)) throw new Error("That view has no usable id.");
  if (others.some((v) => v.id === view.id)) throw new Error("That view is already saved.");
  if (others.some((v) => v.name.toLowerCase() === name.toLowerCase())) throw new Error(`There is already a view called “${name}”.`);
  if (others.length >= MAX_VIEWS) throw new Error(`Keep up to ${MAX_VIEWS} views. Remove one first.`);
  const filters = Object.fromEntries(
    FACETS.map((f) => {
      const values = view.filters[f] ?? [];
      if (!Array.isArray(values) || values.some((v) => typeof v !== "string")) throw new Error("That view's filters can't be read.");
      return [f, [...new Set(values)]];
    }),
  ) as SavedView["filters"];
  return { filters, id: view.id, name, ...(view.soon && { soon: true }) };
}

export const membersService: MembersService = {
  get: async (id) => {
    await latency();
    const all = store.read().toSorted(byName);
    const i = all.findIndex((m) => m.id === id);
    const record = all[i];
    if (!record) return null;
    const prev = all[i - 1];
    const next = all[i + 1];
    return {
      member: strip(record),
      next: next && { id: next.id, name: next.name },
      plans: PLANS,
      prev: prev && { id: prev.id, name: prev.name },
      profile: profileOf(record),
    };
  },
  invite: async (input) => {
    await latency();
    const name = input.name.trim().replace(/\s+/g, " ");
    const contactName = input.contact.name.trim();
    const email = input.contact.email.trim().toLowerCase();
    if (!name) throw new Error("Enter the company's name.");
    if (name.length > 80) throw new Error("Keep the name under 80 characters.");
    const twin = store.read().find((m) => m.name.toLowerCase() === name.toLowerCase());
    if (twin) throw new Error(`${twin.name} is already a member.`);
    if (!LOCATIONS.includes(input.location)) throw new Error("Pick a location.");
    if (!isPlan(input.plan)) throw new Error("Pick a plan.");
    if (!demo.staff.includes(input.owner)) throw new Error("Pick an owner from the team.");
    if (!Number.isInteger(input.seats) || input.seats < 1 || input.seats > 200) throw new Error("Seats run from 1 to 200.");
    if (!contactName) throw new Error("Enter who we should write to.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new Error("Enter a valid email address.");
    const member: StoredMember = {
      contact: { email, name: contactName, role: "Main contact" },
      id: `m-${Date.now().toString(36)}`,
      location: input.location,
      mrr: PRICES[input.plan] * input.seats,
      name,
      owner: input.owner,
      plan: input.plan,
      renews: addDays(demo.today, 30),
      seats: [0, input.seats],
      since: demo.today.slice(0, 7),
      status: "Trial",
      tags: [],
    };
    store.update((all) => [...all, member]);
    // The contact accepts a little later, in the inbox, as they would from their email.
    await inboxService.post({
      at: new Date(Date.now() + ACCEPTS_AFTER_MS).toISOString(),
      href: `/members/${member.id}`,
      icon: "joined",
      key: `members:accepted:${member.id}`,
      module: "members",
      text: `accepted the invite for ${name}`,
      who: contactName,
      workspace: workspaceAt(member.location),
    });
    return strip(member);
  },
  inviteOptions: async () => {
    await latency();
    return { currency: demo.currency, locations: LOCATIONS, plans: PLANS, prices: PRICES, staff: demo.staff, you: demo.you };
  },
  list: async () => {
    await latency();
    return { currency: demo.currency, members: store.read().map(strip), savedViews: views.read(), staff: demo.staff, today: demo.today, you: demo.you };
  },
  remove: async (id) => {
    await latency();
    const member = find(id);
    const { [id]: profile, ...rest } = profiles.read();
    removed.update((all) => ({ ...all, [id]: { member, profile } }));
    store.update((all) => all.filter((m) => m.id !== id));
    profiles.write(rest);
    await inboxService.post({ href: `/members/${id}`, icon: "left", key: `members:removed:${id}`, module: "members", read: true, text: `You removed ${member.name}`, workspace: workspaceAt(member.location) });
  },
  findRemoved: async (id) => {
    await latency();
    const kept = removed.read()[id];
    return kept ? strip(kept.member) : null;
  },
  restore: async (id) => {
    await latency();
    const kept = removed.read()[id];
    if (!kept) throw new Error("That member can't be brought back.");
    const twin = store.read().find((m) => m.id === id || m.name.toLowerCase() === kept.member.name.toLowerCase());
    if (twin) throw new Error(`${twin.name} is already a member.`);
    store.update((all) => [...all, kept.member]);
    if (kept.profile) profiles.update((all) => ({ ...all, [id]: kept.profile as ProfileRecord }));
    removed.update(({ [id]: back, ...rest }) => {
      void back;
      return rest;
    });
    await inboxService.withdraw(`members:removed:${id}`);
    return strip(kept.member);
  },
  update: async (id, patch) => {
    await latency();
    const current = find(id);
    if (patch.owner !== undefined && !demo.staff.includes(patch.owner)) throw new Error("Pick an owner from the team.");
    if (patch.plan !== undefined && !isPlan(patch.plan)) throw new Error("Pick a plan.");
    const plan = patch.plan ?? current.plan;
    const next: StoredMember = {
      ...current,
      mrr: patch.plan && patch.plan !== current.plan ? PRICES[patch.plan] * current.seats[1] : current.mrr,
      owner: patch.owner ?? current.owner,
      plan,
      tags: patch.tags ? cleanTags(patch.tags) : current.tags,
    };
    store.update((all) => all.map((m) => (m.id === id ? next : m)));
    return strip(next);
  },
  // The directory
  reassign: async (ids, owner) => {
    await latency();
    if (!demo.staff.includes(owner)) throw new Error("Pick an owner from the team.");
    const all = store.read();
    const missing = ids.filter((id) => !all.some((m) => m.id === id));
    if (missing.length) throw new Error(missing.length === 1 ? "That member no longer exists." : `${missing.length} of those members no longer exist.`);
    store.write(all.map((m) => (ids.includes(m.id) ? { ...m, owner } : m)));
  },
  retag: async (changes) => {
    await latency();
    const clean = new Map(changes.map((c) => [find(c.id).id, cleanTags(c.tags)]));
    store.update((all) => all.map((m) => (clean.has(m.id) ? { ...m, tags: clean.get(m.id) ?? m.tags } : m)));
  },
  removeView: async (id) => {
    await latency();
    if (!views.read().some((v) => v.id === id)) throw new Error("That view was already removed.");
    views.update((all) => all.filter((v) => v.id !== id));
  },
  saveView: async (view) => {
    await latency();
    const saved = checkView(view, views.read());
    views.update((all) => [...all, saved]);
    return saved;
  },

  // One member's profile
  addNote: async (id, note) => {
    await latency();
    find(id);
    const text = note.text.trim();
    if (!text) throw new Error("Write something in the note.");
    if (text.length > 2000) throw new Error("Keep notes under 2,000 characters.");
    if ((profiles.read()[id]?.log ?? []).some((e) => e.id === note.id)) throw new Error("That note is already saved.");
    changeProfile(id, (r) => ({ ...r, log: [...r.log, { at: new Date().toISOString(), id: note.id, kind: "note", text, who: author() }] }));
  },
  pinNote: async (id, entryId, pinned) => {
    await latency();
    const record = find(id);
    // Notes are saved before a pin on them (the save queue keeps order), so the note is always there to find.
    if (pinned && !profileOf(record).activity.some((a) => a.id === entryId && a.kind === "note")) throw new Error("Only notes can be pinned.");
    if (pinned && (profiles.read()[id]?.pinned.length ?? 0) >= 20) throw new Error("Pin up to 20 notes.");
    changeProfile(id, (r) => ({ ...r, pinned: pinned ? [...new Set([...r.pinned, entryId])] : r.pinned.filter((p) => p !== entryId) }));
  },
  sendCardLink: async (id, email) => {
    await latency();
    const record = find(id);
    if (!profileOf(record).card.expired) throw new Error("Their card hasn't expired.");
    const to = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to)) throw new Error("That contact has no valid email address.");
    changeProfile(id, (r) => ({ ...r, log: [...r.log, { at: new Date().toISOString(), card: true, id: `card-${Date.now().toString(36)}`, kind: "email", text: `Card update link sent to ${to}.`, who: author() }] }));
  },
  sendReminder: async (id, invoiceId, email) => {
    await latency();
    const record = find(id);
    const invoice = profileOf(record).invoices.find((i) => i.id === invoiceId);
    if (!invoice) throw new Error(`${invoiceId} isn't one of ${record.name}'s invoices.`);
    if (invoice.status !== "late") throw new Error(`${invoiceId} isn't late.`);
    if (invoice.reminded) throw new Error(`A reminder for ${invoiceId} already went out.`);
    const to = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to)) throw new Error("That contact has no valid email address.");
    changeProfile(id, (r) => ({ ...r, log: [...r.log, { at: new Date().toISOString(), id: `rem-${invoiceId}-${Date.now().toString(36)}`, invoice: invoiceId, kind: "email", text: `Reminder for ${invoiceId} sent to ${to}.`, who: author() }] }));
  },
  setBadge: async (id, name, active) => {
    await latency();
    person(find(id), name);
    changeProfile(id, (r) => ({ ...r, pausedBadges: active ? r.pausedBadges.filter((p) => p !== name) : [...new Set([...r.pausedBadges, name])] }));
  },
  setMainContact: async (id, name) => {
    await latency();
    person(find(id), name);
    changeProfile(id, (r) => ({ ...r, mainContact: name }));
  },
  setResizeOffer: async (id, offer) => {
    await latency();
    const record = find(id);
    if (offer && (!Number.isInteger(offer.desks) || offer.desks < 1 || offer.desks > record.seats[1])) throw new Error(`Offer between 1 and ${record.seats[1]} desks.`);
    if (offer && (!Number.isFinite(offer.monthly) || offer.monthly < 0)) throw new Error("The offer needs a monthly price.");
    changeProfile(id, (r) => ({ ...r, offer: offer && { desks: offer.desks, monthly: Math.round(offer.monthly) } }));
  },
  setSignalDone: async (id, signal, done) => {
    await latency();
    const record = find(id);
    if (done && !profileOf(record).signals.some((s) => s.label === signal)) throw new Error("That signal no longer applies.");
    changeProfile(id, (r) => ({ ...r, doneSignals: done ? [...new Set([...r.doneSignals, signal])] : r.doneSignals.filter((s) => s !== signal) }));
  },
  undoCardLink: async (id) => {
    await latency();
    find(id);
    const log = profiles.read()[id]?.log ?? [];
    const last = log.findLast((e) => e.card);
    if (!last) throw new Error("No card link to take back.");
    changeProfile(id, (r) => ({ ...r, log: r.log.filter((e) => e.id !== last.id) }));
  },
};
