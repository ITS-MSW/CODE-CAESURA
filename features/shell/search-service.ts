import { financeService } from "@/features/finance/service";
import { bookingsService } from "@/features/bookings/service";
import { automationsService } from "@/features/automations/service";
import { clientsService } from "@/features/clients/service";
import { supportService } from "@/features/support/service";
import { contractsService } from "@/features/contracts/service";
import { integrationsService } from "@/features/integrations/service";
import { leadsService } from "@/features/leads/service";
import { mailService } from "@/features/mail/service";
import { membersService } from "@/features/members/service";
import { networkService } from "@/features/network/service";
import { workService } from "@/features/work/service";

export type RecordKind = "member" | "client" | "lead" | "booking" | "invoice" | "quote" | "contract" | "task" | "note" | "document" | "request" | "issue" | "article" | "workflow" | "contact" | "mail" | "integration";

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
  if (area === "leads" && sub) return `lead:${decodeURIComponent(sub)}`;
  if (area === "contracts" && sub === "quotes" && id && id !== "new") return `quote:${decodeURIComponent(id)}`;
  if (area === "contracts" && sub && sub !== "quotes" && sub !== "new") return `contract:${decodeURIComponent(sub)}`;
  if (area === "finance" && sub === "invoices" && id && id !== "new") return `invoice:kept:${decodeURIComponent(id)}`;
  if (area === "finance" && url.searchParams.get("invoice")) return `invoice:${url.searchParams.get("invoice")}`;
  if (area === "work" && sub === "docs" && id) return `document:${decodeURIComponent(id)}`;
  if (area === "work" && !sub && url.searchParams.get("board")) return `document:${url.searchParams.get("board")}`;
  if (area === "work" && !sub && url.searchParams.get("task")) return `task:${url.searchParams.get("task")}`;
  if (area === "work" && !sub && url.searchParams.get("note")) return `note:${url.searchParams.get("note")}`;
  if (area === "support" && !sub && url.searchParams.get("request")) return `request:${url.searchParams.get("request")}`;
  if (area === "support" && !sub && url.searchParams.get("issue")) return `issue:${url.searchParams.get("issue")}`;
  if (area === "support" && !sub && url.searchParams.get("article")) return `article:${url.searchParams.get("article")}`;
  if (area === "automations" && sub) return `workflow:${decodeURIComponent(sub)}`;
  if (area === "network" && !sub && url.searchParams.get("contact")) return `contact:${url.searchParams.get("contact")}`;
  if (area === "mail" && !sub && url.searchParams.get("thread")) return `mail:${url.searchParams.get("thread")}`;
  return null;
}

async function build(): Promise<SearchRecord[]> {
  // Payments stay out: reading them takes the live payment the Payments view shows on arrival.
  const [members, clients, leads, bookings, receivables, kept, quotes, contracts, tasks, notes, docs, timeline, boards, support, automations, network, mail, integrations] = await Promise.all([
    membersService.list(),
    clientsService.list(),
    leadsService.list(),
    bookingsService.list(),
    financeService.receivables(),
    financeService.invoices(),
    contractsService.quotes(),
    contractsService.contracts(),
    workService.tasks(),
    workService.notes(),
    workService.docs(),
    workService.timeline(),
    workService.boards(),
    supportService.index(),
    automationsService.index(),
    networkService.index(),
    mailService.index(),
    integrationsService.index(),
  ]);
  const projects = new Map(timeline.projects.map((p) => [p.id, p]));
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
    ...leads.rows.map((l) => ({
      detail: [{ contacted: "Contacted", lost: "Lost", new: "New", proposal: "Proposal", tour: "Tour booked", won: "Won" }[l.stage], l.locations[0], l.owner].filter(Boolean).join(" · "),
      href: `/leads/${encodeURIComponent(l.id)}`,
      key: `lead:${l.id}`,
      keywords: [l.contact.name, l.contact.email, l.owner, l.temperature, l.source, ...l.locations, ...l.tags],
      kind: "lead" as const,
      title: l.name,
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
    ...quotes.rows.map((q) => ({
      detail: [q.customer || "No client yet", q.plan].filter(Boolean).join(" · "),
      href: `/contracts/quotes/${encodeURIComponent(q.id)}`,
      key: `quote:${q.id}`,
      keywords: [q.customer, q.owner, q.status, q.location, "quote"],
      kind: "quote" as const,
      title: q.customer ? `${q.number} · ${q.customer}` : q.number,
    })),
    ...contracts.rows.map((c) => ({
      detail: [c.plan, c.location, c.status === "ended" && "Ended"].filter(Boolean).join(" · "),
      href: `/contracts/${encodeURIComponent(c.id)}`,
      key: `contract:${c.id}`,
      keywords: [c.client, c.owner, c.status, c.name, "contract"],
      kind: "contract" as const,
      title: `${c.number} · ${c.client}`,
    })),
    ...tasks.tasks.map((t) => ({
      detail: [t.done ? "Done" : t.due ? dateOf(t.due) : "No date", t.owner, t.record?.name].filter(Boolean).join(" · "),
      href: `/work?task=${encodeURIComponent(t.id)}`,
      key: `task:${t.id}`,
      keywords: [t.owner, t.priority, t.record?.name ?? "", "task", "to-do"],
      kind: "task" as const,
      title: t.title,
    })),
    ...timeline.tasks.map((t) => ({
      detail: [t.status === "done" ? "Done" : t.milestone ? dateOf(t.start) : `${dateOf(t.start)} to ${dateOf(t.end)}`, t.owner, projects.get(t.project)?.name].filter(Boolean).join(" · "),
      href: `/work?view=timeline&task=${encodeURIComponent(t.id)}`,
      key: `task:${t.id}`,
      keywords: [t.owner, t.status, projects.get(t.project)?.name ?? "", projects.get(t.project)?.location ?? "", t.milestone ? "milestone" : "", "timeline", "project", "task"],
      kind: "task" as const,
      title: t.title,
    })),
    ...boards.boards.map((b) => ({
      detail: [`${b.items.length} ${b.items.length === 1 ? "item" : "items"}`, b.owner].filter(Boolean).join(" · "),
      href: `/work?view=boards&board=${encodeURIComponent(b.id)}`,
      key: `document:${b.id}`,
      keywords: [b.owner ?? "", "board", "whiteboard", "brainstorm", "plan"],
      kind: "document" as const,
      title: b.name,
    })),
    ...notes.notes.map((n) => ({
      detail: [n.author, n.record?.name].filter(Boolean).join(" · "),
      href: `/work?view=notes&note=${encodeURIComponent(n.id)}`,
      key: `note:${n.id}`,
      keywords: [n.author, n.kind, n.record?.name ?? "", "note"],
      kind: "note" as const,
      title: n.title,
    })),
    ...docs.rows.map((d) => ({
      detail: `${d.location} · ${d.status}`,
      href: `/work/docs/${encodeURIComponent(d.id)}`,
      key: `document:${d.id}`,
      keywords: [d.location, d.folder, d.owner, d.status, ...d.tags, "document"],
      kind: "document" as const,
      title: d.title,
    })),
    ...support,
    ...automations,
    ...network,
    ...mail,
    ...integrations,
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
