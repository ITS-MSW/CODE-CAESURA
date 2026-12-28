import type { MemberRole, SettingsMember, SettingsPasskey, SettingsProps, SettingsSession, SettingsValues } from "@/components/screens/settings";
import { settings as demo } from "@/demo/screens/settings";
import { authService } from "@/features/auth/service";
import { createMockStore, latency } from "@/lib/mock/store";

/** What the settings screen is drawn from: its props without callbacks, initial view state and styling. */
export type SettingsData = { [K in keyof SettingsProps as K extends `on${string}` | `initial${string}` | "className" ? never : K]: SettingsProps[K] };
export type SettingsInvite = SettingsData["invites"][number];
export interface SettingsTeam {
  members: SettingsMember[];
  invites: SettingsInvite[];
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
  /** Invites new people; an address already a member or invited is refused. */
  invite(people: { email: string; role: MemberRole }[]): Promise<SettingsInvite[]>;
  resendInvite(email: string): Promise<SettingsInvite>;
  cancelInvite(email: string): Promise<void>;
  /** Puts a withdrawn invite back where it was, as undo does. */
  restoreInvite(invite: SettingsInvite): Promise<void>;
  changeRole(email: string, role: MemberRole): Promise<SettingsMember>;
  removeMember(email: string): Promise<void>;
  /** Puts a removed member back where they were, with their role, as undo does. */
  restoreMember(member: SettingsMember): Promise<void>;
  /** Whether the workspace is set to be deleted. */
  deletion(): Promise<boolean>;
  scheduleDeletion(): Promise<void>;
  cancelDeletion(): Promise<void>;
}

/** The demo, plus what the screen keeps beside it: where removed rows stood, and a scheduled deletion. */
type SettingsState = SettingsData & { deletionScheduled?: boolean; was?: Record<string, number> };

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
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const today = () => new Date().toLocaleDateString("en-US", { day: "numeric", month: "short" });

function findMember(email: string) {
  const member = store.read().members.find((m) => same(m.email, email));
  if (!member) throw new Error(`${email} is not in this workspace`);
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
    if (!passkey.name.trim()) throw new Error("Name the passkey");
    if (store.read().passkeys.some((k) => k.id === passkey.id)) throw new Error("That passkey is already added");
    return store.update((data) => ({ ...data, passkeys: [...data.passkeys, passkey] })).passkeys;
  },
  cancelDeletion: async () => {
    await latency();
    if (!store.read().deletionScheduled) throw new Error("The workspace is not set to be deleted");
    store.update((data) => ({ ...data, deletionScheduled: false }));
  },
  cancelInvite: async (email) => {
    await latency();
    if (!store.read().invites.some((i) => same(i.email, email))) throw new Error(`No invite for ${email}`);
    takeOut(
      "invites",
      (i) => same(i.email, email),
      (i) => i.email,
    );
  },
  changeRole: async (email, role) => {
    await latency();
    const member = findMember(email);
    if (member.role === "Owner") throw new Error("The owner's role can't change here");
    if (role === "Owner") throw new Error("A workspace has one owner");
    const next = { ...member, role };
    store.update((data) => ({ ...data, members: data.members.map((m) => (m.email === member.email ? next : m)) }));
    return next;
  },
  deletion: async () => {
    await latency();
    return Boolean(store.read().deletionScheduled);
  },
  invite: async (people) => {
    await latency();
    const { invites, members } = store.read();
    const sent: SettingsInvite[] = [];
    for (const person of people) {
      const email = person.email.trim().toLowerCase();
      if (!EMAIL.test(email)) throw new Error(`${person.email} looks incomplete`);
      if (person.role === "Owner") throw new Error("A workspace has one owner");
      if (members.some((m) => same(m.email, email))) throw new Error(`${email} is already a member`);
      if ([...invites, ...sent].some((i) => same(i.email, email))) throw new Error(`${email} is already invited`);
      sent.push({ email, role: person.role, sent: today() });
    }
    store.update((data) => ({ ...data, invites: [...sent, ...data.invites] }));
    return sent;
  },
  load: async () => {
    await latency();
    const { deletionScheduled: _, was: __, ...shown } = store.read();
    return shown;
  },
  removeMember: async (email) => {
    await latency();
    const member = findMember(email);
    if (member.role === "Owner") throw new Error("The owner can't be removed");
    takeOut(
      "members",
      (m) => m.email === member.email,
      (m) => m.email,
    );
  },
  removePasskey: async (passkeyId) => {
    await latency();
    if (!store.read().passkeys.some((k) => k.id === passkeyId)) throw new Error("That passkey is already gone");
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
    if (!invite) throw new Error(`No invite for ${email}`);
    const next = { ...invite, sent: today() };
    store.update((data) => ({ ...data, invites: data.invites.map((i) => (i === invite ? next : i)) }));
    return next;
  },
  restoreInvite: async (invite) => {
    await latency();
    const { invites, members } = store.read();
    if (invites.some((i) => same(i.email, invite.email))) throw new Error(`${invite.email} is already invited`);
    if (members.some((m) => same(m.email, invite.email))) throw new Error(`${invite.email} has joined since`);
    putBack("invites", invite, invite.email);
  },
  restoreMember: async (member) => {
    await latency();
    if (store.read().members.some((m) => same(m.email, member.email))) throw new Error(`${member.name} is already in this workspace`);
    putBack("members", member, member.email);
  },
  restorePasskey: async (passkey) => {
    await latency();
    if (store.read().passkeys.some((k) => k.id === passkey.id)) throw new Error("That passkey is already back");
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
    if (taken) throw new Error(`${clean.email} belongs to ${taken.name}`);
    // Your row in the team shows the name and email you just saved.
    store.update((all) => ({
      ...all,
      members: all.members.map((m) => (same(m.email, all.values.email) ? { ...m, email: clean.email, name: clean.name } : m)),
      values: clean,
    }));
    return clean;
  },
  scheduleDeletion: async () => {
    await latency();
    if (store.read().deletionScheduled) throw new Error("The workspace is already set to be deleted");
    store.update((data) => ({ ...data, deletionScheduled: true }));
  },
  sessions: async () => {
    await latency();
    return store.read().sessions;
  },
  signOut: async (sessionIds) => {
    await latency();
    const { sessions } = store.read();
    if (sessions.some((s) => s.current && sessionIds.includes(s.id))) throw new Error("This device can't sign itself out here");
    const missing = sessionIds.find((id) => !sessions.some((s) => s.id === id));
    if (missing) throw new Error("That device is already signed out");
    takeOut(
      "sessions",
      (s) => sessionIds.includes(s.id),
      (s) => s.id,
    );
    return store.read().sessions;
  },
  team: async () => {
    await latency();
    const { invites, members } = store.read();
    return { invites, members };
  },
};
