import type { MemberRole, SettingsDeletion, SettingsMember, SettingsPasskey, SettingsProps, SettingsSession, SettingsValues } from "@/components/screens/settings";
import { settings as demo } from "@/demo/screens/settings";
import { authService } from "@/features/auth/service";
import { inboxService } from "@/features/shell/inbox-service";
import { createMockStore, latency } from "@/lib/mock/store";
import { pdfOf } from "./invoice-pdf";

/** What the settings screen is drawn from: its props without callbacks, initial view state and styling. */
export type SettingsData = { [K in keyof SettingsProps as K extends `on${string}` | `initial${string}` | "className" ? never : K]: SettingsProps[K] };
export type SettingsInvite = SettingsData["invites"][number];
export interface SettingsTeam {
  members: SettingsMember[];
  invites: SettingsInvite[];
}
export type SettingsBilling = SettingsData["billing"];
export type SettingsInvoice = SettingsData["invoices"][number];

/** A plan the workspace can be on. */
export interface PlanOption {
  id: string;
  name: string;
  /** Per seat a month, in euros. */
  price: number;
  /** Most seats it takes; none for no limit. */
  maxSeats?: number;
}

/** What the plan picker opens on. */
export interface PlanChoice {
  plans: PlanOption[];
  plan: string;
  seats: number;
  /** Members and pending invites, the fewest seats a plan can have. */
  seatsUsed: number;
  /** Days until the plan renews, for what a change costs now. */
  daysLeft: number;
}

/** A plan change, as stored: the billing it leaves and the invoice it charged, if any. */
export interface PlanChange {
  billing: SettingsBilling;
  invoices: SettingsInvoice[];
  charged?: SettingsInvoice;
}

/** What settings need from a backend. Swap `settingsService` for a real one. */
export interface SettingsService {
  /** Everything the settings screen shows. */
  load(): Promise<SettingsData>;
  /** Checks and stores the form; throws with a plain message when a value is wrong. */
  save(values: SettingsValues): Promise<SettingsValues>;
  sessions(): Promise<SettingsSession[]>;
  /** Signs these devices out; this one can't be. */
  signOut(sessionIds: string[]): Promise<SettingsSession[]>;
  /** Puts signed-out devices back where they were, as undo does. */
  restoreSessions(sessions: SettingsSession[]): Promise<SettingsSession[]>;
  addPasskey(passkey: SettingsPasskey): Promise<SettingsPasskey[]>;
  removePasskey(passkeyId: string): Promise<SettingsPasskey[]>;
  /** Puts a removed passkey back where it was, as undo does. */
  restorePasskey(passkey: SettingsPasskey): Promise<SettingsPasskey[]>;
  team(): Promise<SettingsTeam>;
  /** Invites new people, noted in the inbox; an address already a member or invited is refused. */
  invite(people: { email: string; role: MemberRole }[]): Promise<SettingsInvite[]>;
  resendInvite(email: string): Promise<SettingsInvite>;
  cancelInvite(email: string): Promise<void>;
  /** Puts a withdrawn invite back where it was, as undo does. */
  restoreInvite(invite: SettingsInvite): Promise<void>;
  changeRole(email: string, role: MemberRole): Promise<SettingsMember>;
  removeMember(email: string): Promise<void>;
  /** Puts a removed member back where they were, with their role, as undo does. */
  restoreMember(member: SettingsMember): Promise<void>;
  /** When the workspace is set to be deleted, or null. */
  deletion(): Promise<SettingsDeletion | null>;
  /** Sets the workspace to be deleted on that day, and tells the inbox; members keep access until then in this mock. */
  scheduleDeletion(deletion: SettingsDeletion): Promise<SettingsDeletion>;
  cancelDeletion(): Promise<void>;
  /** The plans on offer and where the workspace stands. */
  plans(): Promise<PlanChoice>;
  /** Moves to a plan and seat count; a bigger bill is charged now for the days left, a smaller one starts at renewal. */
  changePlan(plan: string, seats: number): Promise<PlanChange>;
  /** Puts a new card on file; only its brand and last four digits are kept. */
  updateCard(number: string, expiry: string): Promise<SettingsBilling>;
  /** The invoice as a PDF file. */
  invoiceFile(invoiceId: string): Promise<Blob>;
}

/**
 * The demo, plus what the screen keeps beside it: where removed rows stood,
 * a scheduled deletion, the plan's renewal day and the card's expiry.
 * `deletionScheduled` is how a deletion was kept before it had a day.
 */
type SettingsState = SettingsData & {
  deletionScheduled?: boolean;
  deletion?: SettingsDeletion | null;
  renewsOn?: string;
  cardExpiry?: string;
  /** What each invoice charged for, by id, as its file says. */
  charges?: Record<string, string>;
  was?: Record<string, number>;
};

const PLANS: PlanOption[] = [
  { id: "starter", maxSeats: 5, name: "Starter", price: 12 },
  { id: "team", maxSeats: 50, name: "Team", price: 29 },
  { id: "scale", name: "Scale", price: 49 },
];
const DAY = 86_400_000;
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const shortDay = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { day: "numeric", month: "short", timeZone: "UTC" });
const euros = (n: number) => `€${n.toLocaleString("en-US", { maximumFractionDigits: 2, minimumFractionDigits: Number.isInteger(n) ? 0 : 2 })}`;
const invoiceEuros = (n: number) => `€${n.toLocaleString("en-US", { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`;
const priceOf = (price: string) => Number(price.replace(/[^0-9.]/g, ""));
/** The next time a day like "Jan 14" comes round, as YYYY-MM-DD. */
function nextOccurrence(shown: string) {
  const now = new Date();
  for (const year of [now.getUTCFullYear(), now.getUTCFullYear() + 1]) {
    const at = Date.parse(`${shown} ${year} 12:00 UTC`);
    if (Number.isFinite(at) && at > now.getTime()) return isoDay(at);
  }
  return isoDay(now.getTime() + 30 * DAY);
}
/** The card's network, from its first digits. */
function brandOf(digits: string) {
  if (digits.startsWith("4")) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(digits)) return "Mastercard";
  if (/^3[47]/.test(digits)) return "Amex";
  return "Card";
}
/** The Luhn check every card number passes. */
function luhn(digits: string) {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2) d = d * 2 > 9 ? d * 2 - 9 : d * 2;
    sum += d;
  }
  return sum % 10 === 0;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const BIO_LIMIT = 160;

/**
 * The demo, seen by whoever is signed in: the form and the owner's row
 * carry the session's name and email.
 */
function seed(): SettingsState {
  const session = authService.current();
  if (!session) return demo;
  const { email, name } = session.user;
  const owner = demo.members.find((m) => m.role === "Owner")?.email;
  return {
    ...demo,
    members: demo.members.map((m) => (m.email === owner ? { ...m, email, name } : m)),
    values: { ...demo.values, email, name },
  };
}

const store = createMockStore<SettingsState>("settings", seed);

/** When the workspace goes, read the way it was kept then or now. */
function deletionOf(data: SettingsState): SettingsDeletion | null {
  if (data.deletion) return data.deletion;
  return data.deletionScheduled ? { scheduledFor: isoDay(Date.now() + 30 * DAY) } : null;
}
const renewsOnOf = (data: SettingsState) => data.renewsOn ?? nextOccurrence(data.billing.renews);
const planNamed = (name: string) => PLANS.find((p) => p.name === name || p.id === name);
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const today = () => new Date().toLocaleDateString("en-US", { day: "numeric", month: "short" });

/** The inbox key for something done to one person, by their address. */
const personKey = (what: string, email: string) => `settings:${what}:${email.trim().toLowerCase().replace(/[^\w@.-]/g, "_").slice(0, 100)}`;
const TEAM = "/settings?section=members";

function findMember(email: string) {
  const member = store.read().members.find((m) => same(m.email, email));
  if (!member) throw new Error(`${email} is not in this workspace.`);
  return member;
}

type Listed = "members" | "invites" | "passkeys" | "sessions";
const keyOf = (list: Listed, id: string) => `${list}:${id.toLowerCase()}`;

/** Takes rows out of a list and remembers where each stood, so undo can put it back there. */
function takeOut<L extends Listed>(list: L, gone: (row: SettingsState[L][number]) => boolean, idOf: (row: SettingsState[L][number]) => string) {
  store.update((data) => {
    const rows = data[list] as SettingsState[L][number][];
    const was = { ...data.was };
    rows.forEach((row, i) => {
      if (gone(row)) was[keyOf(list, idOf(row))] = i;
    });
    return { ...data, [list]: rows.filter((row) => !gone(row)), was };
  });
}

/** Puts a row back where it stood when it was taken out, or at the end. */
function putBack<L extends Listed>(list: L, row: SettingsState[L][number], id: string) {
  store.update((data) => {
    const rows = [...(data[list] as SettingsState[L][number][])];
    const key = keyOf(list, id);
    const at = data.was?.[key] ?? rows.length;
    rows.splice(Math.min(at, rows.length), 0, row);
    const { [key]: _, ...was } = data.was ?? {};
    return { ...data, [list]: rows, was };
  });
}

/** The first problem with a form, in words, or null when it can be saved. */
function problemWith(values: SettingsValues, takenSlugs: string[]): string | null {
  if (!values.name.trim()) return "Add your name";
  if (!EMAIL.test(values.email)) return "That email looks incomplete";
  if (values.bio.length > BIO_LIMIT) return `About is ${values.bio.length - BIO_LIMIT} characters over`;
  if (!values.workspace.trim()) return "Give the workspace a name";
  if (values.slug.length < 3) return "The workspace address needs at least 3 characters";
  if (!SLUG.test(values.slug)) return "Use lowercase letters, numbers and dashes in the address";
  if (takenSlugs.includes(values.slug)) return `${values.slug} is already in use`;
  if (!values.locations.length) return "Keep at least one location";
  if (values.locations.some((l) => !l.trim())) return "Name every location";
  if (new Set(values.locations.map((l) => l.trim().toLowerCase())).size !== values.locations.length) return "Two locations have the same name";
  if (values.quietHours && values.quietFrom === values.quietTo) return "Quiet hours need different start and end times";
  return null;
}

export const settingsService: SettingsService = {
  addPasskey: async (passkey) => {
    await latency();
    if (!passkey.name.trim()) throw new Error("Name the passkey.");
    if (store.read().passkeys.some((k) => k.id === passkey.id)) throw new Error("That passkey is already added.");
    return store.update((data) => ({ ...data, passkeys: [...data.passkeys, passkey] })).passkeys;
  },
  cancelDeletion: async () => {
    await latency();
    if (!deletionOf(store.read())) throw new Error("The workspace is not set to be deleted.");
    const { values } = store.update((data) => ({ ...data, deletion: null, deletionScheduled: undefined }));
    // Replaces the notice that it was scheduled.
    await inboxService.post({ href: "/settings?section=general", icon: "kept", key: "settings:deletion", module: "settings", read: true, text: `You cancelled deleting ${values.workspace}` });
  },
  cancelInvite: async (email) => {
    await latency();
    if (!store.read().invites.some((i) => same(i.email, email))) throw new Error(`No invite for ${email}.`);
    takeOut(
      "invites",
      (i) => same(i.email, email),
      (i) => i.email,
    );
  },
  changeRole: async (email, role) => {
    await latency();
    const member = findMember(email);
    if (member.role === "Owner") throw new Error("The owner's role can't change here.");
    if (role === "Owner") throw new Error("A workspace has one owner.");
    const next = { ...member, role };
    store.update((data) => ({ ...data, members: data.members.map((m) => (m.email === member.email ? next : m)) }));
    return next;
  },
  changePlan: async (planId, seats) => {
    await latency();
    const data = store.read();
    const plan = planNamed(planId);
    if (!plan) throw new Error("That plan is not on offer.");
    const used = data.members.length + data.invites.length;
    if (!Number.isInteger(seats) || seats < 1) throw new Error("Pick how many seats.");
    if (seats < used) throw new Error(`${used === 1 ? "1 seat is" : `${used} seats are`} in use; remove people or invites first.`);
    if (plan.maxSeats && seats > plan.maxSeats) throw new Error(`${plan.name} takes up to ${plan.maxSeats} seats.`);
    const was = data.billing;
    if (plan.name === was.plan && seats === was.seats) throw new Error("That is the plan you are on.");
    const renewsOn = renewsOnOf(data);
    const daysLeft = Math.max(0, Math.ceil((Date.parse(`${renewsOn}T12:00:00Z`) - Date.now()) / DAY));
    // The difference for the days left in this period, charged now when it costs more.
    const due = Math.round(((plan.price * seats - priceOf(was.price) * was.seats) * daysLeft) / 30 * 100) / 100;
    const billing: SettingsBilling = { ...was, plan: plan.name, price: euros(plan.price), seats };
    const number = Math.max(0, ...data.invoices.map((i) => Number(i.id.replace(/\D/g, "")) || 0)) + 1;
    const charged: SettingsInvoice | undefined = due > 0 ? { amount: invoiceEuros(due), date: shortDay(isoDay(Date.now())), id: `INV-${number}`, status: "Paid" } : undefined;
    const what = `${plan.name} plan, ${seats} seats, ${shortDay(isoDay(Date.now()))} – ${shortDay(renewsOn)}`;
    const next = store.update((all) => ({
      ...all,
      billing,
      charges: charged ? { ...all.charges, [charged.id]: what } : all.charges,
      invoices: charged ? [charged, ...all.invoices] : all.invoices,
      renewsOn,
    }));
    return { billing: next.billing, charged, invoices: next.invoices };
  },
  deletion: async () => {
    await latency();
    return deletionOf(store.read());
  },
  invite: async (people) => {
    await latency();
    const { invites, members } = store.read();
    const sent: SettingsInvite[] = [];
    for (const person of people) {
      const email = person.email.trim().toLowerCase();
      if (!EMAIL.test(email)) throw new Error(`${person.email} looks incomplete.`);
      if (person.role === "Owner") throw new Error("A workspace has one owner.");
      if (members.some((m) => same(m.email, email))) throw new Error(`${email} is already a member.`);
      if ([...invites, ...sent].some((i) => same(i.email, email))) throw new Error(`${email} is already invited.`);
      sent.push({ email, role: person.role, sent: today() });
    }
    store.update((data) => ({ ...data, invites: [...sent, ...data.invites] }));
    const [first] = sent;
    if (first) await inboxService.post({ href: TEAM, icon: "invited", module: "settings", read: true, text: sent.length === 1 ? `You invited ${first.email} as ${first.role}` : `You invited ${sent.length} people to the team` });
    return sent;
  },
  invoiceFile: async (invoiceId) => {
    await latency();
    const { billing, charges, invoices, values } = store.read();
    const invoice = invoices.find((i) => i.id === invoiceId);
    if (!invoice) throw new Error(`No invoice ${invoiceId}.`);
    const owner = store.read().members.find((m) => m.role === "Owner");
    return pdfOf(
      [
        { bold: true, size: 18, text: "Invoice", y: 72 },
        { right: true, size: 10, text: invoice.id, x: 539, y: 70 },
        { size: 9, text: "Billed to", y: 120 },
        { bold: true, text: values.workspace, y: 136 },
        ...(owner ? [{ text: `${owner.name} · ${owner.email}`, y: 150 }] : []),
        { size: 9, text: "Date", x: 380, y: 120 },
        { text: invoice.date, x: 380, y: 136 },
        { size: 9, text: "Status", x: 470, y: 120 },
        { text: invoice.status, x: 470, y: 136 },
        { text: charges?.[invoice.id] ?? "Monthly subscription", y: 210 },
        { size: 9, text: `Paid by ${billing.card}`, y: 224 },
        { bold: true, text: "Total", y: 250 },
        { bold: true, right: true, text: invoice.amount, x: 539, y: 250 },
      ],
      `${invoice.id} · ${values.workspace}`,
    );
  },
  load: async () => {
    await latency();
    const data = store.read();
    const { deletionScheduled: _, deletion: __, renewsOn: ___, cardExpiry: ____, charges: _c, was: _____, ...shown } = data;
    return { ...shown, billing: { ...shown.billing, renews: shortDay(renewsOnOf(data)) }, deletion: deletionOf(data) };
  },
  plans: async () => {
    await latency();
    const data = store.read();
    const daysLeft = Math.max(0, Math.ceil((Date.parse(`${renewsOnOf(data)}T12:00:00Z`) - Date.now()) / DAY));
    return { daysLeft, plan: planNamed(data.billing.plan)?.id ?? "team", plans: PLANS, seats: data.billing.seats, seatsUsed: data.members.length + data.invites.length };
  },
  removeMember: async (email) => {
    await latency();
    const member = findMember(email);
    if (member.role === "Owner") throw new Error("The owner can't be removed.");
    takeOut(
      "members",
      (m) => m.email === member.email,
      (m) => m.email,
    );
    await inboxService.post({ href: TEAM, icon: "left", key: personKey("removed", member.email), module: "settings", read: true, text: `You removed ${member.name} from the team` });
  },
  removePasskey: async (passkeyId) => {
    await latency();
    if (!store.read().passkeys.some((k) => k.id === passkeyId)) throw new Error("That passkey is already gone.");
    takeOut(
      "passkeys",
      (k) => k.id === passkeyId,
      (k) => k.id,
    );
    return store.read().passkeys;
  },
  resendInvite: async (email) => {
    await latency();
    const invite = store.read().invites.find((i) => same(i.email, email));
    if (!invite) throw new Error(`No invite for ${email}.`);
    const next = { ...invite, sent: today() };
    store.update((data) => ({ ...data, invites: data.invites.map((i) => (i === invite ? next : i)) }));
    return next;
  },
  restoreInvite: async (invite) => {
    await latency();
    const { invites, members } = store.read();
    if (invites.some((i) => same(i.email, invite.email))) throw new Error(`${invite.email} is already invited.`);
    if (members.some((m) => same(m.email, invite.email))) throw new Error(`${invite.email} has joined since.`);
    putBack("invites", invite, invite.email);
  },
  restoreMember: async (member) => {
    await latency();
    if (store.read().members.some((m) => same(m.email, member.email))) throw new Error(`${member.name} is already in this workspace.`);
    putBack("members", member, member.email);
    await inboxService.withdraw(personKey("removed", member.email));
  },
  restorePasskey: async (passkey) => {
    await latency();
    if (store.read().passkeys.some((k) => k.id === passkey.id)) throw new Error("That passkey is already back.");
    putBack("passkeys", passkey, passkey.id);
    return store.read().passkeys;
  },
  restoreSessions: async (sessions) => {
    await latency();
    // Back in the order they were listed, so each lands where it stood.
    const order = store.read().was ?? {};
    const sorted = sessions.toSorted((a, b) => (order[keyOf("sessions", a.id)] ?? 0) - (order[keyOf("sessions", b.id)] ?? 0));
    for (const s of sorted) if (!store.read().sessions.some((x) => x.id === s.id)) putBack("sessions", s, s.id);
    return store.read().sessions;
  },
  save: async (values) => {
    await latency();
    const data = store.read();
    const problem = problemWith(values, data.takenSlugs);
    if (problem) throw new Error(problem);
    const clean = { ...values, bio: values.bio.trim(), email: values.email.trim(), locations: values.locations.map((l) => l.trim()), name: values.name.trim(), workspace: values.workspace.trim() };
    const taken = data.members.find((m) => same(m.email, clean.email) && !same(m.email, data.values.email));
    if (taken) throw new Error(`${clean.email} belongs to ${taken.name}.`);
    // Your row in the team shows the name and email you just saved.
    store.update((all) => ({
      ...all,
      members: all.members.map((m) => (same(m.email, all.values.email) ? { ...m, email: clean.email, name: clean.name } : m)),
      values: clean,
    }));
    return clean;
  },
  scheduleDeletion: async (deletion) => {
    await latency();
    if (deletionOf(store.read())) throw new Error("The workspace is already set to be deleted.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(deletion.scheduledFor) || deletion.scheduledFor <= isoDay(Date.now())) throw new Error("Pick a day after today.");
    const { values } = store.update((data) => ({ ...data, deletion: { scheduledFor: deletion.scheduledFor }, deletionScheduled: undefined }));
    // The one thing done here that everyone should notice, so it comes in unread.
    await inboxService.post({ href: "/settings?section=general", icon: "deletion", key: "settings:deletion", module: "settings", text: `${values.workspace} will be deleted on ${shortDay(deletion.scheduledFor)}` });
    return { scheduledFor: deletion.scheduledFor };
  },
  sessions: async () => {
    await latency();
    return store.read().sessions;
  },
  signOut: async (sessionIds) => {
    await latency();
    const { sessions } = store.read();
    if (sessions.some((s) => s.current && sessionIds.includes(s.id))) throw new Error("This device can't sign itself out here.");
    const missing = sessionIds.find((id) => !sessions.some((s) => s.id === id));
    if (missing) throw new Error("That device is already signed out.");
    takeOut(
      "sessions",
      (s) => sessionIds.includes(s.id),
      (s) => s.id,
    );
    return store.read().sessions;
  },
  updateCard: async (raw, expiry) => {
    await latency();
    const digits = raw.replace(/[\s-]/g, "");
    if (!/^\d{13,19}$/.test(digits) || !luhn(digits)) throw new Error("That card number doesn't look right.");
    const [, mm, yy] = /^(\d{2})\s*\/\s*(\d{2})$/.exec(expiry.trim()) ?? [];
    const month = Number(mm);
    if (!mm || !yy || month < 1 || month > 12) throw new Error("Write the expiry as MM/YY.");
    const now = new Date();
    if (2000 + Number(yy) < now.getUTCFullYear() || (2000 + Number(yy) === now.getUTCFullYear() && month < now.getUTCMonth() + 1)) throw new Error("That card has expired.");
    const card = `${brandOf(digits)} ending ${digits.slice(-4)}`;
    return store.update((data) => ({ ...data, billing: { ...data.billing, card }, cardExpiry: `${mm}/${yy}` })).billing;
  },
  team: async () => {
    await latency();
    const { invites, members } = store.read();
    return { invites, members };
  },
};
