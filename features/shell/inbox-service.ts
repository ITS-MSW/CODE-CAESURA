import { authService } from "@/features/auth/service";
import { createMockStore, latency } from "@/lib/mock/store";

/** The pictures an item can carry when its module's icon says too little. The inbox draws each one. */
export const INBOX_ICONS = ["sent", "failed", "opened", "refund", "booked", "joined", "left", "invited", "deletion", "kept"] as const;
export type InboxIcon = (typeof INBOX_ICONS)[number];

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
  /** Put away: out of the list and the count, kept under Archived until it's restored or ages out. */
  archived?: boolean;
  icon?: InboxIcon;
  /** Names the event it tells, so a later post about it replaces it and undo can take it back. */
  key?: string;
}

/**
 * What a module posts when something happens worth seeing later. The inbox
 * gives it an id and a time; what the signed-in person did themselves comes
 * in read, so it can be found again without ringing the bell.
 */
export interface InboxPost {
  module: string;
  text: string;
  href: string;
  who?: string;
  icon?: InboxIcon;
  mention?: boolean;
  read?: boolean;
  /** Like `bookings:booked:bk-1`. A post with a key already in the inbox replaces that item. */
  key?: string;
  /** When it happens, as an ISO time. A later one waits and arrives then, while the app is open or on the next visit. */
  at?: string;
  /** The workspace it belongs to: the signed-in one when left out, every workspace with null. `workspaceAt` finds one by location. */
  workspace?: string | null;
}

/** One change to the inbox while the app is open. */
export type InboxChange = { kind: "arrived"; item: InboxItem } | { kind: "gone"; ids: string[] };

/** What the inbox needs from a backend. Swap `inboxService` for a real one. */
export interface InboxService {
  /** Everything, archived items included and marked, newest first. */
  list(): Promise<InboxItem[]>;
  setRead(ids: string[], read: boolean): Promise<void>;
  /** Puts items away. The newest archived ones are kept to restore; older ones age out. */
  archive(ids: string[]): Promise<void>;
  /** Brings archived items back, from Archived or an undo. */
  restore(ids: string[]): Promise<void>;
  /** The next item to arrive while the app is open, once; null when nothing is due. */
  next(): Promise<InboxItem | null>;
  /** Adds an item, or holds it until its time. Modules post through their own services. */
  post(item: InboxPost): Promise<InboxItem>;
  /** Takes back what was posted under a key, arrived or still waiting, as when the change it told is undone. */
  withdraw(key: string): Promise<void>;
  /** Calls back on every item that arrives or goes, until the returned function is called. */
  subscribe(listener: (change: InboxChange) => void): () => void;
}

type Seed = Omit<InboxItem, "at"> & { minutesAgo: number };

// Each item points at a record the other modules really have.
const SEED: Seed[] = [
  { href: "/finance?view=payments&payment=py_3Qh8", id: "n1", minutesAgo: 34, module: "finance", text: "Fjord Robotics' €980 payment failed", workspace: "canal" },
  { href: "/members/m2?tab=activity", id: "n2", mention: true, minutesAgo: 52, module: "members", text: "mentioned you on Bosphorus Systems", who: "Noah Berger", workspace: "riverside" },
  { href: "/dashboard", id: "n3", minutesAgo: 96, module: "dashboard", text: "OPS-482 is high priority and nobody has it", workspace: "atlas" },
  { href: "/bookings?month=2026-12", id: "n4", minutesAgo: 140, module: "bookings", text: "held Board meeting for Halden Health, tentative", who: "Inès Laurent", workspace: "atlas" },
  { href: "/finance?view=receivables&invoice=i6", id: "n5", minutesAgo: 310, module: "finance", read: true, text: "MW-2377 is 38 days late", workspace: "canal" },
  { href: "/dashboard", id: "n6", mention: true, minutesAgo: 1300, module: "dashboard", text: "assigned you Heating off in office 3.2", who: "Karim Haddad", workspace: "riverside" },
  { href: "/settings?section=members", id: "n7", minutesAgo: 1460, module: "settings", read: true, text: "accepted your invite to the Community team", who: "Lena Fischer" },
  { href: "/members/m2", id: "n8", minutesAgo: 2900, module: "members", read: true, text: "Bosphorus Systems ends on Jan 15", workspace: "riverside" },
  { href: "/bookings?month=2026-12", id: "n9", minutesAgo: 4400, module: "bookings", read: true, text: "booked an office tour for Tidewater Analytics", who: "Salma Idrissi", workspace: "atlas" },
];
// The live payment the Payments view shows arriving, told here too.
const LIVE: Omit<InboxItem, "at"> = { href: "/finance?view=payments&payment=py_3Qk9", id: "n10", module: "finance", text: "Lotus Commerce paid €1,180", workspace: "atlas" };

interface Stored {
  items: InboxItem[];
  arrived: boolean;
  /** Posted for later, soonest first. Kept from before holding existed, it is missing. */
  held?: InboxItem[];
}

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const store = createMockStore<Stored>("inbox", () => ({ arrived: false, items: SEED.map(({ minutesAgo, ...item }) => ({ ...item, at: ago(minutesAgo) })) }));
const newestFirst = (a: InboxItem, b: InboxItem) => b.at.localeCompare(a.at);
const TEXT_LIMIT = 160;
/** How many archived items stay to restore; the oldest go first. */
export const ARCHIVE_LIMIT = 50;

const listeners = new Set<(change: InboxChange) => void>();
const tell = (change: InboxChange) => {
  for (const listener of listeners) listener(change);
};

/** The signed-in person's workspace at a location, by its name, like "Riverside"; undefined when none is called that. */
export function workspaceAt(location: string | undefined) {
  if (!location) return undefined;
  const wanted = location.trim().toLowerCase();
  return authService.current()?.workspaces?.find((w) => w.name.toLowerCase() === wanted)?.id;
}

/** Moves held items whose time has come into the list, and tells listeners. */
function deliverDue() {
  const now = Date.now();
  const { held = [] } = store.read();
  const due = held.filter((n) => Date.parse(n.at) <= now);
  if (due.length === 0) return;
  store.update((s) => ({ ...s, held: (s.held ?? []).filter((n) => !due.includes(n)), items: [...due, ...s.items].toSorted(newestFirst) }));
  for (const item of due) tell({ item, kind: "arrived" });
}

// One timer for the soonest held item, set again after each change; nothing runs while nothing waits.
let timer: ReturnType<typeof setTimeout> | undefined;
function arm() {
  if (typeof window === "undefined") return;
  clearTimeout(timer);
  timer = undefined;
  const soonest = store.read().held?.[0];
  if (!soonest) return;
  // Browsers cap a timer near 24.8 days; a later item waits for the next arm.
  const wait = Math.min(Math.max(0, Date.parse(soonest.at) - Date.now()), 2 ** 31 - 1);
  timer = setTimeout(() => {
    deliverDue();
    arm();
  }, wait);
}

/** Takes out every item and held item under a key, telling listeners about the ones that were showing. */
function takeKey(key: string) {
  const { items, held = [] } = store.read();
  const gone = items.filter((n) => n.key === key).map((n) => n.id);
  if (gone.length === 0 && !held.some((n) => n.key === key)) return;
  store.update((s) => ({ ...s, held: (s.held ?? []).filter((n) => n.key !== key), items: s.items.filter((n) => n.key !== key) }));
  if (gone.length) tell({ ids: gone, kind: "gone" });
}

function checkPost(item: InboxPost) {
  const text = item.text.trim().replace(/\s+/g, " ");
  if (!text) throw new Error("A notification needs some text.");
  if (!item.href.startsWith("/")) throw new Error("A notification opens a page in the app.");
  if (!item.module.trim()) throw new Error("Say which module a notification is about.");
  if (item.at !== undefined && Number.isNaN(Date.parse(item.at))) throw new Error("That notification's time can't be read.");
  if (item.key !== undefined && !/^[\w:@.-]{1,120}$/.test(item.key)) throw new Error("That notification's key can't be used.");
  // A long name never stops the change it tells about: the text is cut at a word instead.
  if (text.length <= TEXT_LIMIT) return text;
  const cut = text.slice(0, TEXT_LIMIT - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ") > TEXT_LIMIT / 2 ? cut.lastIndexOf(" ") : cut.length).replace(/[\s,.;:–-]+$/, "")}…`;
}

export const inboxService: InboxService = {
  archive: async (ids) => {
    await latency();
    const wanted = new Set(ids);
    if (!store.read().items.some((n) => wanted.has(n.id) && !n.archived)) throw new Error(ids.length === 1 ? "That notification is already gone." : "Those notifications are already gone.");
    store.update((s) => {
      const items = s.items.map((n) => (wanted.has(n.id) ? { ...n, archived: true } : n));
      // Only the newest archived items are kept to restore.
      const kept = new Set(items.filter((n) => n.archived).toSorted(newestFirst).slice(0, ARCHIVE_LIMIT).map((n) => n.id));
      return { ...s, items: items.filter((n) => !n.archived || kept.has(n.id)) };
    });
  },
  list: async () => {
    await latency();
    deliverDue();
    arm();
    return store.read().items.toSorted(newestFirst);
  },
  next: async () => {
    await latency();
    if (store.read().arrived) return null;
    const item = { ...LIVE, at: new Date().toISOString() };
    store.update((s) => ({ ...s, arrived: true, items: [item, ...s.items.filter((n) => n.id !== item.id)] }));
    return item;
  },
  // Posting rides on the call of the module that posts, so it adds no wait of its own.
  post: async (input) => {
    const text = checkPost(input);
    const { workspace = authService.current()?.workspace.id, at, ...rest } = input;
    const item: InboxItem = {
      ...rest,
      at: at ?? new Date().toISOString(),
      id: `n-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      text,
      ...(workspace && { workspace }),
    };
    if (item.key) takeKey(item.key);
    if (Date.parse(item.at) > Date.now()) {
      store.update((s) => ({ ...s, held: [...(s.held ?? []), item].toSorted((a, b) => a.at.localeCompare(b.at)) }));
      arm();
      return item;
    }
    store.update((s) => ({ ...s, items: [item, ...s.items] }));
    tell({ item, kind: "arrived" });
    return item;
  },
  restore: async (ids) => {
    await latency();
    const wanted = new Set(ids);
    const found = store.read().items.filter((n) => wanted.has(n.id));
    if (found.length < wanted.size) throw new Error(ids.length === 1 ? "That notification can't come back anymore." : "Some of those can't come back anymore.");
    store.update((s) => ({ ...s, items: s.items.map((n) => (wanted.has(n.id) ? { ...n, archived: false } : n)) }));
  },
  setRead: async (ids, read) => {
    await latency();
    const wanted = new Set(ids);
    store.update((s) => ({ ...s, items: s.items.map((n) => (wanted.has(n.id) ? { ...n, read } : n)) }));
  },
  subscribe: (listener) => {
    listeners.add(listener);
    arm();
    return () => {
      listeners.delete(listener);
    };
  },
  withdraw: async (key) => {
    takeKey(key);
    arm();
  },
};
