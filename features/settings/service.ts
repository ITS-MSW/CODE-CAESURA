import type { MemberRole, SettingsMember, SettingsProps, SettingsSession, SettingsValues } from "@/components/screens/settings";
import { settings as demo } from "@/demo/screens/settings";
import { authService } from "@/features/auth/service";
import { createMockStore, latency } from "@/lib/mock/store";

export type SettingsData = Omit<SettingsProps, "className">;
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
  /** Ends every session but this one. */
  signOutOthers(): Promise<SettingsSession[]>;
  team(): Promise<SettingsTeam>;
  invite(email: string, role: MemberRole): Promise<SettingsInvite>;
  cancelInvite(email: string): Promise<void>;
  changeRole(email: string, role: MemberRole): Promise<SettingsMember>;
  removeMember(email: string): Promise<void>;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const BIO_LIMIT = 160;

/**
 * The demo, seen by whoever is signed in: the form and the owner's row
 * carry the session's name and email.
 */
function seed(): SettingsData {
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

const store = createMockStore<SettingsData>("settings", seed);
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function findMember(email: string) {
  const member = store.read().members.find((m) => same(m.email, email));
  if (!member) throw new Error(`${email} is not in this workspace`);
  return member;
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
  if (values.quietHours && values.quietFrom === values.quietTo) return "Quiet hours need different start and end times";
  return null;
}

export const settingsService: SettingsService = {
  load: async () => {
    await latency();
    return store.read();
  },
  save: async (values) => {
    await latency();
    const problem = problemWith(values, store.read().takenSlugs);
    if (problem) throw new Error(problem);
    const clean = { ...values, bio: values.bio.trim(), locations: values.locations.map((l) => l.trim()), name: values.name.trim(), workspace: values.workspace.trim() };
    store.update((data) => ({ ...data, values: clean }));
    return clean;
  },
  cancelInvite: async (email) => {
    await latency();
    if (!store.read().invites.some((i) => same(i.email, email))) throw new Error(`No invite for ${email}`);
    store.update((data) => ({ ...data, invites: data.invites.filter((i) => !same(i.email, email)) }));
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
  invite: async (raw, role) => {
    await latency();
    const email = raw.trim().toLowerCase();
    const { invites, members } = store.read();
    if (!EMAIL.test(email)) throw new Error("That email looks incomplete");
    if (role === "Owner") throw new Error("A workspace has one owner");
    if (members.some((m) => same(m.email, email))) throw new Error(`${email} is already a member`);
    if (invites.some((i) => same(i.email, email))) throw new Error(`${email} is already invited`);
    const invite: SettingsInvite = { email, role, sent: "Just now" };
    store.update((data) => ({ ...data, invites: [invite, ...data.invites] }));
    return invite;
  },
  removeMember: async (email) => {
    await latency();
    const member = findMember(email);
    if (member.role === "Owner") throw new Error("The owner can't be removed");
    store.update((data) => ({ ...data, members: data.members.filter((m) => m.email !== member.email) }));
  },
  sessions: async () => {
    await latency();
    return store.read().sessions;
  },
  signOutOthers: async () => {
    await latency();
    return store.update((data) => ({ ...data, sessions: data.sessions.filter((s) => s.current) })).sessions;
  },
  team: async () => {
    await latency();
    const { invites, members } = store.read();
    return { invites, members };
  },
};
