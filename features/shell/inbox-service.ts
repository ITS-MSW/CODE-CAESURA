import { createMockStore, latency } from "@/lib/mock/store";

/** One thing that happened that someone on the team should see. */
export interface InboxItem {
  id: string;
  /** Who did it. Without one it's the app telling you, like a failed payment. */
  who?: string;
  /** What happened, read after `who` when there is one. */
  text: string;
  /** Where it opens. */
  href: string;
  /** The module it's about, for its icon. */
  module: string;
  /** ISO time. */
  at: string;
  /** The workspace it belongs to. Without one it shows in every workspace. */
  workspace?: string;
  mention?: boolean;
  read?: boolean;
}

/** What the inbox needs from a backend. Swap `inboxService` for a real one. */
export interface InboxService {
  /** Everything not archived, newest first. */
  list(): Promise<InboxItem[]>;
  setRead(ids: string[], read: boolean): Promise<void>;
  archive(id: string): Promise<void>;
  /** Puts an archived item back, for undo. */
  restore(item: InboxItem): Promise<void>;
  /** The next item to arrive while the app is open, once; null when nothing is due. */
  next(): Promise<InboxItem | null>;
}

type Seed = Omit<InboxItem, "at"> & { minutesAgo: number };

// Each item points at a record the other modules really have.
const SEED: Seed[] = [
  { href: "/billing?payment=py_3Qh8", id: "n1", minutesAgo: 34, module: "billing", text: "Fjord Robotics' €980 payment failed", workspace: "canal" },
  { href: "/members/m2?tab=activity", id: "n2", mention: true, minutesAgo: 52, module: "members", text: "mentioned you on Bosphorus Systems", who: "Noah Berger", workspace: "riverside" },
  { href: "/dashboard", id: "n3", minutesAgo: 96, module: "dashboard", text: "OPS-482 is high priority and nobody has it", workspace: "atlas" },
  { href: "/bookings?month=2026-12", id: "n4", minutesAgo: 140, module: "bookings", text: "held Board meeting for Halden Health, tentative", who: "Inès Laurent", workspace: "atlas" },
  { href: "/billing?view=receivables&invoice=i6", id: "n5", minutesAgo: 310, module: "billing", read: true, text: "MW-2377 is 38 days late", workspace: "canal" },
  { href: "/dashboard", id: "n6", mention: true, minutesAgo: 1300, module: "dashboard", text: "assigned you Heating off in office 3.2", who: "Karim Haddad", workspace: "riverside" },
  { href: "/settings?section=members", id: "n7", minutesAgo: 1460, module: "settings", read: true, text: "accepted your invite to the Community team", who: "Lena Fischer" },
  { href: "/members/m2", id: "n8", minutesAgo: 2900, module: "members", read: true, text: "Bosphorus Systems ends on Jan 15", workspace: "riverside" },
  { href: "/bookings?month=2026-12", id: "n9", minutesAgo: 4400, module: "bookings", read: true, text: "booked an office tour for Tidewater Analytics", who: "Salma Idrissi", workspace: "atlas" },
];
// The live payment the Payments view shows arriving, told here too.
const LIVE: Omit<InboxItem, "at"> = { href: "/billing?payment=py_3Qk9", id: "n10", module: "billing", text: "Lotus Commerce paid €1,180", workspace: "atlas" };

interface Stored {
  items: InboxItem[];
  arrived: boolean;
}

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const store = createMockStore<Stored>("inbox", () => ({ arrived: false, items: SEED.map(({ minutesAgo, ...item }) => ({ ...item, at: ago(minutesAgo) })) }));
const newestFirst = (a: InboxItem, b: InboxItem) => b.at.localeCompare(a.at);

export const inboxService: InboxService = {
  archive: async (id) => {
    await latency();
    if (!store.read().items.some((n) => n.id === id)) throw new Error("That notification is already gone.");
    store.update((s) => ({ ...s, items: s.items.filter((n) => n.id !== id) }));
  },
  list: async () => {
    await latency();
    return store.read().items.toSorted(newestFirst);
  },
  next: async () => {
    await latency();
    if (store.read().arrived) return null;
    const item = { ...LIVE, at: new Date().toISOString() };
    store.update((s) => ({ arrived: true, items: [item, ...s.items.filter((n) => n.id !== item.id)] }));
    return item;
  },
  restore: async (item) => {
    await latency();
    store.update((s) => ({ ...s, items: [...s.items.filter((n) => n.id !== item.id), item].toSorted(newestFirst) }));
  },
  setRead: async (ids, read) => {
    await latency();
    const wanted = new Set(ids);
    store.update((s) => ({ ...s, items: s.items.map((n) => (wanted.has(n.id) ? { ...n, read } : n)) }));
  },
};
