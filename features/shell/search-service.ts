import { financeService } from "@/features/finance/service";
import { bookingsService } from "@/features/bookings/service";
import { clientsService } from "@/features/clients/service";
import { membersService } from "@/features/members/service";

export type RecordKind = "member" | "client" | "booking" | "invoice";

/** One thing ⌘K can open, with the address that opens it. */
export interface SearchRecord {
  /** `<kind>:<id>`, unique across kinds. */
  key: string;
  kind: RecordKind;
  title: string;
  /** A few words that tell two records apart, like a plan and a location. */
  detail: string;
  href: string;
  keywords: string[];
}

/** What the shell searches. A real backend would answer `records` from one search endpoint. */
export interface SearchService {
  /** Every record ⌘K can find, members first. */
  records(): Promise<SearchRecord[]>;
  /** The record an address opens, if it opens one. Reads the last `records()`. */
  resolve(href: string): Promise<SearchRecord | null>;
}

const day = new Intl.DateTimeFormat("en", { day: "numeric", month: "short" });
const money = new Intl.NumberFormat("en", { maximumFractionDigits: 0 });
const dateOf = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return day.format(new Date(y ?? 0, (m ?? 1) - 1, d ?? 1));
};

/**
 * The record an address points at, as `<kind>:<id>`, so `/members/m1?tab=people`
 * and `/members/m1` count as one place.
 */
export function recordKeyOf(href: string): string | null {
  const url = new URL(href, "http://local");
  const [, area, sub, id] = url.pathname.split("/");
  if (area === "members" && sub) return `member:${decodeURIComponent(sub)}`;
  if (area === "clients" && sub) return `client:${decodeURIComponent(sub)}`;
  if (area === "finance" && sub === "invoices" && id && id !== "new") return `invoice:kept:${decodeURIComponent(id)}`;
  if (area === "finance" && url.searchParams.get("invoice")) return `invoice:${url.searchParams.get("invoice")}`;
  return null;
}

async function build(): Promise<SearchRecord[]> {
  // Payments stay out: reading them takes the live payment the Payments view shows on arrival.
  const [members, clients, bookings, receivables, kept] = await Promise.all([membersService.list(), clientsService.list(), bookingsService.list(), financeService.receivables(), financeService.invoices()]);
  const sentNumbers = new Set(receivables.invoices.map((r) => r.number));
  return [
    ...members.members.map((m) => ({
      detail: `${m.plan} · ${m.location}`,
      href: `/members/${encodeURIComponent(m.id)}`,
      key: `member:${m.id}`,
      keywords: [m.location, m.owner, m.status, ...m.tags],
      kind: "member" as const,
      title: m.name,
    })),
    ...clients.rows.map((c) => ({
      detail: [c.plan, c.location, c.archived && "Archived"].filter(Boolean).join(" · "),
      href: `/clients/${encodeURIComponent(c.id)}`,
      key: `client:${c.id}`,
      keywords: [c.location, c.owner, c.status, c.health, ...c.tags],
      kind: "client" as const,
      title: c.name,
    })),
    ...bookings.bookings
      .filter((b) => !b.cancelled)
      .map((b) => ({
        detail: [b.member, dateOf(b.start), b.time].filter(Boolean).join(" · "),
        href: `/bookings?month=${b.start.slice(0, 7)}`,
        key: `booking:${b.id}`,
        keywords: [b.location, b.kind],
        kind: "booking" as const,
        title: b.title,
      })),
    ...receivables.invoices.map((r) => ({
      detail: `${r.customer} · ${receivables.currency}${money.format(r.amount)}`,
      href: `/finance?view=receivables&invoice=${encodeURIComponent(r.id)}`,
      key: `invoice:${r.id}`,
      keywords: [r.customer, r.location, r.late > 0 ? "late overdue" : "open"],
      kind: "invoice" as const,
      title: r.number,
    })),
    // Kept invoices that never reached receivables, like drafts and scheduled ones.
    ...kept
      .filter((k) => !sentNumbers.has(k.number))
      .map((k) => ({
        detail: [k.member, k.status.kind === "draft" ? "Draft" : k.status.kind === "scheduled" ? "Scheduled" : "Sent"].filter(Boolean).join(" · "),
        href: `/finance/invoices/${encodeURIComponent(k.id)}`,
        key: `invoice:kept:${k.id}`,
        keywords: [k.member, k.kind === "credit" ? "credit note" : "invoice", k.status.kind],
        kind: "invoice" as const,
        title: k.number || "Untitled invoice",
      })),
  ];
}

// One read serves every keystroke of an open palette; a later open reads again.
const FRESH_MS = 20_000;
let cache: { at: number; records: Promise<SearchRecord[]> } | null = null;

export const searchService: SearchService = {
  records: () => {
    if (!cache || Date.now() - cache.at > FRESH_MS) {
      const records = build();
      cache = { at: Date.now(), records };
      // A failed read shouldn't stick.
      records.catch(() => {
        cache = null;
      });
    }
    return cache.records;
  },
  resolve: async (href) => {
    const key = recordKeyOf(href);
    if (!key) return null;
    const records = await searchService.records();
    return records.find((r) => r.key === key) ?? null;
  },
};
