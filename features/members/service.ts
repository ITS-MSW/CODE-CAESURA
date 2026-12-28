import { memberDirectory as demo } from "@/demo/screens/member-directory";
import { createMockStore, latency } from "@/lib/mock/store";
import { buildProfile, seedContact } from "./mock-profile";
import { type InviteInput, type InviteOptions, type Member, type MemberContact, type MemberDetail, type MemberList, type MemberPatch, PLANS, type Plan } from "./types";

/** What the members area needs from a backend. Swap `membersService` for a real one. */
export interface MembersService {
  /** Every member company, with the staff who can own them. */
  list(): Promise<MemberList>;
  /** One member and its profile, or null when there is no such member. */
  get(id: string): Promise<MemberDetail | null>;
  /** Changes the owner, tags or plan. A new plan reprices every paid seat. */
  update(id: string, patch: MemberPatch): Promise<Member>;
  remove(id: string): Promise<void>;
  /** Adds a company on a trial, with no one moved in yet. */
  invite(input: InviteInput): Promise<Member>;
  /** The choices the invite form offers. */
  inviteOptions(): Promise<InviteOptions>;
}

type StoredMember = Member & { contact: MemberContact };

const PRICES: { [P in Plan]: number } = { "Dedicated desk": 320, "Hot desk": 200, "Private office": 350, "Virtual office": 150 };
const LOCATIONS = [...new Set(demo.members.map((m) => m.location))];
const MAX_TAGS = 12;

const store = createMockStore<StoredMember[]>("members", () => demo.members.map((m) => ({ ...m, contact: seedContact(m) })));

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
      profile: buildProfile(strip(record), record.contact, demo.staff, demo.today, PRICES),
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
    return strip(member);
  },
  inviteOptions: async () => {
    await latency();
    return { currency: demo.currency, locations: LOCATIONS, plans: PLANS, prices: PRICES, staff: demo.staff, you: demo.you };
  },
  list: async () => {
    await latency();
    return { ...demo, members: store.read().map(strip) };
  },
  remove: async (id) => {
    await latency();
    find(id);
    store.update((all) => all.filter((m) => m.id !== id));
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
};
