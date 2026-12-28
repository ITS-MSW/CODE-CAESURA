import { addDays, addMonths, daysBetween, formatDate } from "@ui-sdk/react/date";
import type { DataViewSavedView } from "@/components/blocks/data-view";
import type { ContractDraft } from "@/components/screens/contract-builder";
import type { ContractActivity, ContractAmendment, ContractEndReason, ContractInvoice, ContractLineItem, ContractRecordUpdate, ContractSeatChange, ContractSigner } from "@/components/screens/contract-record";
import type { PriceListProduct } from "@/components/screens/price-list";
import type { QuoteStatus as ComposerStatus, QuoteComposerDraft, QuoteDraftLine, QuoteLine } from "@/components/screens/quote-composer";
import { clientsService } from "@/features/clients/service";
import { financeService } from "@/features/finance/service";
import { pdfOf, type PdfLine } from "@/features/settings/invoice-pdf";
import { inboxService, workspaceAt } from "@/features/shell/inbox-service";
import { createMockStore, latency, type MockStore } from "@/lib/mock/store";
import { LEAD_QUOTE_SEED } from "./lead-quote-seed";
import { leadForQuote, type QuoteLead, quoteLeads } from "./lead-seam";
import {
  APPROVER,
  COMPANY,
  END_REASON,
  FLOOR,
  planId,
  planLineOf,
  priceAt,
  QUOTE_DISCOUNT,
  quoteFromLead,
  type QuoteFigures,
  quoteLineOf,
  type SeedClient,
  type StoredActivity,
  type StoredContract,
  type StoredQuote,
  type StoredQuoteLine,
  type StoredSigner,
  seedContracts,
  seedQuotes,
  sellable,
  signedAt,
  staffEmail,
  staffRole,
  TODAY,
  VALID_DAYS,
} from "./mock-seed";
import {
  type ClientOption,
  CONTRACT_STATUSES,
  type ContractDetail,
  type ContractDraftKey,
  type ContractList,
  type ContractPatch,
  type ContractRow,
  type ContractStart,
  type ContractStatus,
  type LeadQuoteSummary,
  type ListMemory,
  type NewContract,
  type QuoteDetail,
  type QuoteList,
  type QuotePatch,
  type QuoteRow,
  type QuoteStart,
  type QuoteStatus,
} from "./types";

/** What the contracts area needs from a backend. Swap `contractsService` for a real one. */
export interface ContractsService {
  // Quotes
  /** Every quote, newest first, with saved views and where the list was left. */
  quotes(): Promise<QuoteList>;
  /** One quote and what its composer needs, or null when there is no such quote. */
  quote(id: string): Promise<QuoteDetail | null>;
  /** What a new quote opens with: for a client, a lead, or no one yet. */
  quoteDraft(start: QuoteStart): Promise<QuoteDetail>;
  /** Keeps a new quote as a draft, numbered next in the run, with the composer's draft when it has one; `send` sends it at once, `approval` asks the approver. */
  createQuote(input: QuoteStart & { send?: boolean; draft?: QuoteComposerDraft; figures?: QuoteFigures; approval?: "asked" }): Promise<QuoteRow>;
  /** Keeps the composer's draft as it settles; on a quote that has gone out, the edits wait for its next version. */
  saveQuoteDraft(id: string, draft: QuoteComposerDraft, figures: QuoteFigures): Promise<QuoteRow>;
  /** Takes a send back: the quote is a draft again and its contact's open won't come. */
  unsendQuote(id: string): Promise<QuoteRow>;
  /** Sends a draft under the margin floor to the approver; `approveQuote` keeps the answer, in the inbox. */
  askApproval(id: string): Promise<QuoteRow>;
  approveQuote(id: string): Promise<QuoteRow>;
  /** Sets who a quote is for. */
  setQuoteClient(id: string, clientId: string): Promise<QuoteRow>;
  /** Sends drafts; each contact opens theirs a little later, in the inbox. A draft under the margin floor waits for its approval. */
  sendQuotes(ids: string[]): Promise<QuoteRow[]>;
  /** Records the client's answer on sent quotes. Accepting one says so in the inbox. */
  decideQuotes(ids: string[], answer: "accepted" | "declined"): Promise<QuoteRow[]>;
  /** A quote that went out, and wasn't accepted, becomes a draft of its next version, with any edits made since. */
  reviseQuote(id: string): Promise<QuoteRow>;
  /** Takes each quote's last send, answer or revision back, as undo does. */
  undoQuotes(ids: string[]): Promise<QuoteRow[]>;
  /** A new draft with the same client and lines, numbered next. */
  duplicateQuote(id: string): Promise<QuoteRow>;
  /** Throws away drafts; `restoreQuotes` puts them back, as undo does. */
  deleteQuotes(ids: string[]): Promise<void>;
  restoreQuotes(ids: string[]): Promise<QuoteRow[]>;
  /** Sets owners on several quotes, all or none: bulk actions and their undo. */
  changeQuotes(changes: { id: string; patch: QuotePatch }[]): Promise<QuoteRow[]>;
  saveQuoteViews(views: DataViewSavedView[]): Promise<void>;
  rememberQuotes(memory: ListMemory): Promise<void>;
  /** A lead's quotes, as its record lists them. */
  quotesForLead(leadId: string): Promise<LeadQuoteSummary[]>;
  /** Every lead's quotes at once, by lead id, for the leads list and the pipeline. */
  quotesByLead(): Promise<Record<string, LeadQuoteSummary[]>>;

  // Contracts
  /** Every contract, newest first, with saved views and where the list was left. Contracts ending soon are told to the inbox once. */
  contracts(): Promise<ContractList>;
  /** One contract and its record, or null when there is no such contract. */
  contract(id: string): Promise<ContractDetail | null>;
  /** What the new-contract page opens with, from an accepted quote or a client when given, with the builder's draft as it was left. */
  contractDraft(from: ContractDraftKey): Promise<ContractStart>;
  /** Keeps the builder's draft as it settles, so the page opens with it again. */
  saveContractDraft(from: ContractDraftKey, draft: ContractDraft): Promise<void>;
  /**
   * Keeps a new draft contract for a client. From the builder's draft: its
   * plan at the term's discount, seats, extras, notice and clauses, with
   * each growth step and yearly rise as an amendment from its month. Without
   * one, the quote's lines or the client's plan.
   */
  createContract(input: NewContract): Promise<ContractRow>;
  /** Throws away a contract nobody at the client has signed, as taking back the builder's send does. */
  discardContract(id: string): Promise<void>;
  /** Sets owner, auto-renew or sends drafts for signature on several contracts, all or none. */
  changeContracts(changes: { id: string; patch: ContractPatch }[]): Promise<ContractRow[]>;
  saveContractViews(views: DataViewSavedView[]): Promise<void>;
  rememberContracts(memory: ListMemory): Promise<void>;

  // One contract's record
  /** Changes fields as the record reports them: name, plan, billing, owner, signer, auto-renew, renewal, end. */
  update(id: string, fields: ContractRecordUpdate): Promise<ContractRow>;
  changeSeats(id: string, change: ContractSeatChange): Promise<void>;
  /** Keeps an amendment; one effective today applies at once. */
  amend(id: string, amendment: ContractAmendment): Promise<void>;
  /** Calls off a waiting amendment, or takes back one applied today. */
  cancelAmendment(id: string, amendmentId: string): Promise<void>;
  /** Sends a draft to every waiting signer; they open and sign it a little later, in the inbox. */
  sendForSignature(id: string): Promise<void>;
  resendTo(id: string, signerId: string, email: string): Promise<void>;
  addSigner(id: string, signer: ContractSigner): Promise<void>;
  removeSigner(id: string, signerId: string): Promise<void>;
  /** Puts a removed signer back where they were, for undo. */
  restoreSigner(id: string, signer: ContractSigner, index: number): Promise<void>;
  /** Sends a reminder for a late invoice under the contract. */
  remindInvoice(id: string, invoiceId: string, email: string): Promise<void>;
  /** The contract as a PDF, with its file name. */
  contractFile(id: string): Promise<{ file: Blob; name: string }>;
}

const contractStore = createMockStore<StoredContract[] | null>("contracts", () => null);
const quoteStore = createMockStore<StoredQuote[] | null>("quotes", () => null);
/** Deleted drafts, kept so undo puts them back. */
const quoteBin = createMockStore<StoredQuote[]>("quotes-bin", () => []);
const quoteViews = createMockStore<DataViewSavedView[]>("quotes-views", seedQuoteViews);
const quoteMemory = createMockStore<ListMemory | null>("quotes-view", () => null);
const contractViews = createMockStore<DataViewSavedView[]>("contracts-views", seedContractViews);
const contractMemory = createMockStore<ListMemory | null>("contracts-view", () => null);
/** Contracts already told to the inbox as ending, so each is told once. */
const noticed = createMockStore<string[]>("contracts-noticed", () => []);
/** The builder's drafts, one per quote, or per client without one. */
const builderDrafts = new Map<string, MockStore<ContractDraft | null>>();
function draftStore({ quoteId, clientId }: ContractDraftKey) {
  const key = quoteId ? `quote-${quoteId}` : `client-${clientId ?? "none"}`;
  let store = builderDrafts.get(key);
  if (!store) {
    store = createMockStore<ContractDraft | null>(`contract-draft:${key}`, () => null);
    builderDrafts.set(key, store);
  }
  return store;
}

const BASE = { density: "roomy", filters: {}, group: null, hidden: [], layout: "table", order: [], sort: [] } satisfies DataViewSavedView["state"];
function seedQuoteViews(): DataViewSavedView[] {
  return [
    { id: "waiting", name: "Waiting on clients", state: { ...BASE, filters: { status: { type: "select", values: ["Sent", "Viewed"] } }, sort: [{ dir: "asc", id: "expires" }] } },
    { id: "won", name: "Won", state: { ...BASE, filters: { status: { type: "select", values: ["Accepted"] } }, group: "owner", sort: [{ dir: "desc", id: "monthly" }] } },
    { id: "pipeline", name: "Pipeline", state: { ...BASE, group: "status", layout: "board" } },
  ];
}
function seedContractViews(): DataViewSavedView[] {
  return [
    { id: "renewals", name: "Renewals by March", state: { ...BASE, filters: { renews: { from: null, to: "2027-03-31", type: "range" }, status: { type: "select", values: ["Active", "Expiring"] } }, sort: [{ dir: "asc", id: "renews" }] } },
    { id: "signing", name: "Out for signature", state: { ...BASE, filters: { status: { type: "select", values: ["Draft", "Awaiting signature"] } }, sort: [{ dir: "desc", id: "monthly" }] } },
    { id: "owners", name: "By owner", state: { ...BASE, group: "owner", layout: "board" } },
  ];
}

const MAX_VIEWS = 20;
const LAYOUTS = new Set(["table", "list", "board"]);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DAY = 86_400_000;
/** How long after a send the mock's contact opens a quote. */
const VIEWED_AFTER_MS = 75_000;
/** How far apart the mock's signers open and sign, in signing order. */
const SIGN_STEP_MS = 30_000;
/** Contracts ending within this many days are told to the inbox. */
const ENDING_NOTICE_DAYS = 14;
/** Without auto-renew, a contract this close to renewal shows as expiring. */
const RENEWAL_SOON = 60;
const CURRENCY = "EUR";

const euro = (n: number) => new Intl.NumberFormat("en-IE", { currency: CURRENCY, maximumFractionDigits: 0, style: "currency" }).format(n);
const longDay = (iso: string) => formatDate(iso, "en", { day: "numeric", month: "short", year: "numeric" });
const clean = (text: string) => text.trim().replace(/\s+/g, " ");
const freshId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const nowIso = () => new Date().toISOString();
const monthly = (items: readonly ContractLineItem[]) => items.reduce((n, i) => n + i.qty * i.price, 0);
const signersText = (n: number) => `Sent for signature to ${n} signer${n === 1 ? "" : "s"}`;
/** Runs one call per item, side by side. */
const each = async <T,>(items: readonly T[], run: (item: T) => Promise<unknown>) => {
  await Promise.all(items.map(run));
};
const byNumberDesc = (a: { number: string }, b: { number: string }) => b.number.localeCompare(a.number, "en", { numeric: true });
/** Newest written first; quotes from leads carry numbers of their own, so the day decides. */
const byNewest = (a: { created: string; number: string }, b: { created: string; number: string }) => b.created.localeCompare(a.created) || byNumberDesc(a, b);

const STATUS_LABEL: Record<ContractStatus, string> = { active: "Active", awaiting: "Awaiting signature", draft: "Draft", ended: "Ended", expiring: "Expiring" };

/* ------------------------------------------------------------------ */
/* Seeding: joined from clients and the price list on first use         */
/* ------------------------------------------------------------------ */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "Jan 2025" as 2025-01. */
const monthOf = (label: string) => {
  const [m, y] = label.split(" ");
  const i = MONTHS.indexOf(m ?? "");
  return i >= 0 && y ? `${y}-${String(i + 1).padStart(2, "0")}` : "2025-01";
};

async function clientOptions(): Promise<ClientOption[]> {
  const list = await clientsService.list();
  return list.rows
    .filter((r) => !r.archived)
    .map((r) => ({ id: r.id, location: r.location, logo: r.logo, mrr: r.mrr, name: r.name, plan: r.plan, seats: r.seats.total, ...(r.contact && { contact: r.contact }) }));
}

let seeding: Promise<void> | null = null;

/** Seeds both stores the first time either is read, the way a backend joins its tables. */
async function ready(): Promise<{ contracts: StoredContract[]; quotes: StoredQuote[] }> {
  const c = contractStore.read();
  const q = quoteStore.read();
  if (c && q) return { contracts: c, quotes: q };
  seeding ??= (async () => {
    const [list, prices, leads] = await Promise.all([clientsService.list(), financeService.priceList(), quoteLeads()]);
    const rows = list.rows.filter((r) => !r.archived);
    const details = await Promise.all(rows.map((r) => clientsService.get(r.id)));
    const clients: SeedClient[] = rows.map((r, i) => {
      const record = details[i]?.record;
      const people = (record?.contacts ?? []).toSorted((a, b) => Number(!!b.main) - Number(!!a.main)).map((p) => ({ email: p.email, name: p.name }));
      return {
        autoRenew: r.autoRenew,
        contacts: people,
        id: r.id,
        location: r.location,
        logo: r.logo,
        mrr: r.mrr,
        name: r.name,
        owner: r.owner,
        plan: r.plan,
        renews: r.renews,
        seats: r.seats.total,
        since: record ? monthOf(record.details.since) : "2025-01",
        status: r.status,
        ...(r.contact && { contact: r.contact }),
      };
    });
    const now = nowIso();
    const contracts = seedContracts(clients, prices.products, now);
    const seeded = seedQuotes(clients, prices.products, contracts, now);
    // The quotes the first leads were sent, under their own ids and numbers, for each lead Leads knows.
    const forLeads = LEAD_QUOTE_SEED.flatMap((sent) => {
      const lead = leads.find((l) => l.id === sent.leadId);
      return lead && !seeded.some((x) => x.id === sent.id) ? [quoteFromLead({ ...sent, lead })] : [];
    });
    const quotes = [...seeded, ...forLeads];
    contractStore.write(contracts);
    quoteStore.write(quotes);
    // What the seed has happen in the next few minutes arrives in the inbox then.
    await each(quotes.filter((x) => x.viewAt && x.viewAt > now), postViewed);
    await each(contracts.filter((x) => x.signers.some((s) => s.signAt && s.signAt > now)), postSigned);
  })().finally(() => {
    seeding = null;
  });
  await seeding;
  return { contracts: contractStore.read() ?? [], quotes: quoteStore.read() ?? [] };
}

/* ------------------------------------------------------------------ */
/* Quotes                                                              */
/* ------------------------------------------------------------------ */

/** A sent quote settles as viewed once its contact has opened it. */
function settleQuote(q: StoredQuote): StoredQuote {
  if (q.status === "sent" && q.viewAt && q.viewAt <= nowIso()) return { ...q, status: "viewed" };
  return q;
}

const expiresOf = (q: StoredQuote) => addDays(q.sent ?? TODAY, q.validDays);
function quoteStatus(q: StoredQuote): QuoteStatus {
  if ((q.status === "sent" || q.status === "viewed") && expiresOf(q) < TODAY) return "expired";
  return q.status;
}

/** Every product a quote at this location can offer, with this quote's quantities on its lines. */
function catalogFor(products: readonly PriceListProduct[], location: string, lines: readonly StoredQuoteLine[]): QuoteLine[] {
  const own = new Set(lines.filter((l) => l.name).map((l) => l.name?.toLowerCase()));
  const sold = sellable(products, location).filter((p) => !own.has(p.name.toLowerCase()));
  const catalog = sold.map((p) => {
    const kept = lines.find((l) => l.id === p.id);
    return quoteLineOf(p, location, kept?.quantity ?? (p.kind === "plan" ? 1 : p.id === "a-locker" ? 2 : 1));
  });
  // A plan the price list doesn't sell stays on the quotes that carry it.
  for (const l of lines) if (l.name && l.price !== undefined && !catalog.some((c) => c.id === l.id)) catalog.unshift(planLineOf(l.name, l.price, l.quantity));
  return catalog;
}

/** The composer's yearly billing takes this much off on top of the discount. */
const YEARLY_OFF = 0.05;
const MAX_QUOTE_DISCOUNT = 0.3;
const VALID_CHOICES = new Set([7, 14, 30]);
const isPlanLine = (products: readonly PriceListProduct[]) => (l: { id: string; unit: string }) => l.unit === "seat" || products.some((p) => p.id === l.id && p.kind === "plan");

/** A draft's recommended option: the lines it keeps and what one unit costs a month after its discounts. */
function draftTotals(d: QuoteComposerDraft, products: readonly PriceListProduct[]) {
  const pick = d.options.find((o) => o.id === d.recommended) ?? d.options[0];
  const kept = (pick?.lines ?? []).filter((l) => !l.off);
  const factor = (1 - d.discount) * (d.yearly ? 1 - YEARLY_OFF : 1);
  const plans = kept.filter(isPlanLine(products));
  return { factor, kept, monthly: Math.round(kept.reduce((n, l) => n + l.price * l.quantity, 0) * factor), plan: plans[0]?.name ?? kept[0]?.name ?? "", seats: plans.reduce((n, l) => n + l.quantity, 0) };
}

function figures(q: StoredQuote, products: readonly PriceListProduct[]) {
  const catalog = catalogFor(products, q.location, q.lines);
  if (q.draft) {
    const t = draftTotals(q.draft, products);
    return { catalog, lineCount: t.kept.length, monthly: t.monthly, plan: t.plan, seats: t.seats };
  }
  const on = catalog.filter((c) => q.lines.some((l) => l.id === c.id));
  const list = on.reduce((n, l) => n + l.price * l.quantity, 0);
  const plans = on.filter(isPlanLine(products));
  return { catalog, lineCount: on.length, monthly: Math.round(list * (1 - QUOTE_DISCOUNT)), plan: plans[0]?.name ?? on[0]?.name ?? "", seats: plans.reduce((n, l) => n + l.quantity, 0) };
}

/** How the composer opens a stored quote: a draft waits for or has its approval; anything that went out was sent. */
const composerStatus = (q: StoredQuote): ComposerStatus => (q.status === "draft" ? (q.approval ?? "draft") : "sent");
const underFloor = (q: StoredQuote) => !!q.figures && q.figures.margin < FLOOR;

/** The composer's draft, checked the way a backend would before keeping it. */
function checkDraft(d: QuoteComposerDraft, f: QuoteFigures): { draft: QuoteComposerDraft; figures: QuoteFigures } {
  if (!Array.isArray(d.options) || d.options.length < 1 || d.options.length > 3) throw new Error("A quote has one to three options.");
  if (!d.options.some((o) => o.id === d.recommended)) throw new Error("Recommend one of the options.");
  if (!(d.discount >= 0) || d.discount > MAX_QUOTE_DISCOUNT) throw new Error("The discount runs from 0 to 30%.");
  if (!VALID_CHOICES.has(d.validDays)) throw new Error("A quote holds for 7, 14 or 30 days.");
  const note = d.note.trim();
  if (note.length > 2000) throw new Error("Keep the note under 2,000 characters.");
  for (const o of d.options) {
    if (o.lines.length > 40) throw new Error("Keep an option under 40 lines.");
    for (const l of o.lines) {
      if (!Number.isInteger(l.quantity) || l.quantity < 0 || l.quantity > 1000) throw new Error(`${l.name}: quantities run from 0 to 1,000.`);
      if (!(l.price >= 0) || l.price > 1_000_000) throw new Error(`${l.name}: that price doesn't look right.`);
    }
  }
  if (!Number.isFinite(f.monthly) || !Number.isFinite(f.margin)) throw new Error("That quote's figures can't be read.");
  return { draft: { ...d, note }, figures: { margin: f.margin, monthly: Math.round(f.monthly) } };
}

/** The lines a draft puts on the quote: its recommended option, kept for the lists and the contract. */
function linesOf(d: QuoteComposerDraft, products: readonly PriceListProduct[], location: string): StoredQuoteLine[] {
  const sold = sellable(products, location);
  return draftTotals(d, products).kept.map((l) => (sold.some((p) => p.id === l.id) ? { id: l.id, quantity: l.quantity } : { id: l.id, name: l.name, price: l.listPrice, quantity: l.quantity }));
}

/** A draft's lines at another location's prices; lines it doesn't sell drop off, a price agreed below the list stays. */
function repriced(d: QuoteComposerDraft, products: readonly PriceListProduct[], location: string): QuoteComposerDraft {
  const sold = sellable(products, location);
  const at = (l: QuoteDraftLine): QuoteDraftLine | null => {
    const p = sold.find((x) => x.id === l.id);
    if (!p) return l.name && !products.some((x) => x.id === l.id) ? l : null;
    const fresh = quoteLineOf(p, location, l.quantity);
    return { ...l, cost: fresh.cost, listPrice: fresh.price, price: l.price < l.listPrice ? Math.min(l.price, fresh.price) : fresh.price };
  };
  return { ...d, options: d.options.map((o) => ({ ...o, lines: o.lines.map(at).filter((l): l is QuoteDraftLine => !!l) })) };
}

function quoteRow(q: StoredQuote, products: readonly PriceListProduct[]): QuoteRow {
  const f = figures(q, products);
  return {
    clientId: q.clientId,
    contact: q.contact,
    created: q.created,
    customer: q.customer,
    decided: q.decided ?? null,
    expires: expiresOf(q),
    id: q.id,
    lineCount: f.lineCount,
    location: q.location,
    logo: q.logo,
    monthly: f.monthly,
    number: q.number,
    owner: q.owner,
    plan: f.plan,
    seats: f.seats,
    sent: q.sent ?? null,
    status: quoteStatus(q),
    version: q.version,
    ...(q.leadId && { leadId: q.leadId }),
    ...(q.contractId && { contractId: q.contractId }),
  };
}

async function readQuotes() {
  const { quotes } = await ready();
  if (quotes.some((q) => settleQuote(q) !== q)) quoteStore.write(quotes.map(settleQuote));
  return quoteStore.read() ?? [];
}

function findQuote(id: string): StoredQuote {
  const found = (quoteStore.read() ?? []).find((q) => q.id === id);
  if (!found) throw new Error("That quote no longer exists.");
  return settleQuote(found);
}

function saveQuotes(next: StoredQuote[]) {
  const byId = new Map(next.map((q) => [q.id, q]));
  quoteStore.update((all) => (all ?? []).map((q) => byId.get(q.id) ?? q));
}

/** Each status change keeps how the quote stood before it, so one undo puts it back. */
type QuoteSnapshot = Pick<StoredQuote, "status" | "version" | "sent" | "viewAt" | "decided" | "draft" | "figures" | "edits" | "approval" | "lines" | "validDays">;
const lastStatus = new Map<string, QuoteSnapshot>();
const snapshot = (q: StoredQuote): QuoteSnapshot => ({ approval: q.approval, decided: q.decided, draft: q.draft, edits: q.edits, figures: q.figures, lines: q.lines, sent: q.sent, status: q.status, validDays: q.validDays, version: q.version, viewAt: q.viewAt });

/** The next number in the run: one after every quote ever numbered, thrown-away drafts included. */
function nextQuoteNumber(all: readonly StoredQuote[]) {
  const top = [...all, ...quoteBin.read()].reduce((n, q) => (/^Q-\d{4,6}$/.test(q.number) ? Math.max(n, Number(q.number.slice(2))) : n), 1041);
  return top + 1;
}

const quoteHref = (id: string) => `/contracts/quotes/${encodeURIComponent(id)}`;
const contractHref = (id: string, tab?: string) => `/contracts/${encodeURIComponent(id)}${tab ? `?tab=${tab}` : ""}`;

async function postViewed(q: StoredQuote) {
  if (!q.viewAt) return;
  await inboxService.post({ at: q.viewAt, href: quoteHref(q.id), icon: "opened", key: `contracts:quote-viewed:${q.id}`, module: "contracts", text: `opened ${q.number}`, who: q.contact || q.customer, workspace: workspaceAt(q.location) });
}

async function forClient(clientId: string | null | undefined, lead: QuoteLead | null) {
  const clients = await clientOptions();
  const id = clientId ?? lead?.clientId ?? null;
  return { client: id ? (clients.find((c) => c.id === id) ?? null) : null, clients };
}

function composerFor(q: StoredQuote, products: readonly PriceListProduct[]) {
  const { catalog } = figures(q, products);
  return {
    approver: APPROVER,
    catalog,
    contact: q.contact || "the client",
    currency: "€",
    customer: q.customer || "a new client",
    floor: FLOOR,
    initialStatus: composerStatus(q),
    initialVersion: q.version,
    lines: q.lines.map((l) => l.id),
    reference: q.number,
    today: q.sent ?? TODAY,
    ...(q.draft && { initialDraft: q.draft }),
  };
}

/** The lines a new quote opens with: the client's plan for its seats, and mail handling. */
function startingLines(client: ClientOption | null, products: readonly PriceListProduct[], location: string, seats?: number): StoredQuoteLine[] {
  const plan = client ? products.find((p) => p.kind === "plan" && p.name === client.plan) : sellable(products, location).find((p) => p.kind === "plan");
  const qty = Math.max(1, seats ?? client?.seats ?? 1);
  const first: StoredQuoteLine | null = plan ? { id: plan.id, quantity: qty } : client ? { id: planId(client.plan), name: client.plan, price: Math.round(client.mrr / Math.max(1, client.seats)) || 400, quantity: qty } : null;
  const mail = sellable(products, location).find((p) => p.id === "a-mail");
  return [...(first ? [first] : []), ...(mail ? [{ id: mail.id, quantity: 1 }] : [])];
}

function draftQuote(client: ClientOption | null, lead: QuoteLead | null, products: readonly PriceListProduct[], number: number, owner: string): StoredQuote {
  const location = client?.location ?? lead?.location ?? "Atlas House";
  return {
    clientId: client?.id ?? null,
    contact: client?.contact?.name ?? lead?.contact ?? "",
    created: TODAY,
    customer: client?.name ?? lead?.company ?? "",
    id: `q-${number}`,
    lines: startingLines(client, products, location, lead?.seats),
    location,
    logo: client?.logo ?? lead?.company ?? "",
    number: `Q-${number}`,
    owner,
    status: "draft",
    validDays: VALID_DAYS,
    version: 1,
    ...(lead && { leadId: lead.id }),
  };
}

function checkOwner(owner: string, staff: string[]) {
  if (!staff.includes(owner)) throw new Error("Pick an owner from the team.");
}

function checkViews(list: DataViewSavedView[]): DataViewSavedView[] {
  if (list.length > MAX_VIEWS) throw new Error(`Keep up to ${MAX_VIEWS} views. Remove one first.`);
  const names = new Set<string>();
  const ids = new Set<string>();
  return list.map((v) => {
    const name = clean(v.name);
    if (!name) throw new Error("Give the view a name.");
    if (name.length > 40) throw new Error("Keep view names under 40 characters.");
    if (!/^[\w-]{1,40}$/.test(v.id) || v.id === "all") throw new Error("That view has no usable id.");
    if (ids.has(v.id)) throw new Error("That view is already saved.");
    if (names.has(name.toLowerCase())) throw new Error(`There is already a view called “${name}”.`);
    if (!LAYOUTS.has(v.state.layout)) throw new Error("That view's layout can't be read.");
    ids.add(v.id);
    names.add(name.toLowerCase());
    return { id: v.id, name, state: v.state };
  });
}

const checkMemory = (m: ListMemory) => {
  if (!LAYOUTS.has(m.state.layout)) throw new Error("That layout can't be read.");
  return { state: m.state, viewId: m.viewId };
};

/* ------------------------------------------------------------------ */
/* Contracts                                                           */
/* ------------------------------------------------------------------ */

function contractStatus(c: StoredContract): ContractStatus {
  if (c.status === "draft" || c.status === "awaiting") return c.status;
  if (c.status === "ended" || (c.endsOn && c.endsOn <= TODAY)) return "ended";
  if (c.endsOn) return "expiring";
  if (!c.autoRenew && daysBetween(TODAY, c.renews) <= RENEWAL_SOON) return "expiring";
  return "active";
}

function log(c: StoredContract, entry: { kind: StoredActivity["kind"]; text: string; who?: string; at?: string; id?: string }): StoredContract {
  const line: StoredActivity = { at: entry.at ?? nowIso(), id: entry.id ?? freshId("a"), kind: entry.kind, text: entry.text, ...(entry.who && { who: entry.who }) };
  return { ...c, activity: [line, ...c.activity].toSorted((a, b) => b.at.localeCompare(a.at)) };
}

/**
 * Brings a contract up to now: signers who have opened or signed it since,
 * a contract everyone signed made active, amendments whose day has come,
 * and auto-renewals that are due.
 */
function settleContract(c: StoredContract): StoredContract {
  const now = nowIso();
  let next = c;
  if (c.signers.some((s) => (s.viewAt && s.viewAt <= now && s.status === "sent") || (s.signAt && s.signAt <= now && s.status !== "signed"))) {
    const signers = c.signers.map((s) => {
      if (s.signAt && s.signAt <= now && s.status !== "signed") return { ...s, at: signedAt(s.signAt), status: "signed" as const };
      if (s.viewAt && s.viewAt <= now && s.status === "sent") return { ...s, at: signedAt(s.viewAt), status: "viewed" as const };
      return s;
    });
    next = { ...next, signers };
    for (const s of signers) {
      const was = c.signers.find((x) => x.id === s.id);
      if (s.status === "signed" && was?.status !== "signed") next = log(next, { at: s.signAt, kind: "signature", text: s.side === "us" ? `Signed by ${s.name} for ${COMPANY}` : `Signed by ${s.name}` });
    }
  }
  if (next.status === "awaiting" && next.signers.length > 0 && next.signers.every((s) => s.status === "signed")) next = { ...next, status: "active" };
  const due = next.pending.filter((a) => a.effective <= TODAY);
  if (due.length && next.status !== "ended") {
    const last = due.at(-1) as ContractAmendment;
    next = log({ ...next, items: last.items, pending: next.pending.filter((a) => a.effective > TODAY) }, { kind: "change", text: `Amendment from ${longDay(last.effective)} applied` });
  }
  if (next.autoRenew && !next.endsOn && next.status === "active" && next.renews <= TODAY) {
    let renews = next.renews;
    while (renews <= TODAY) renews = addMonths(renews, next.termMonths);
    next = log({ ...next, renews }, { kind: "change", text: `Renewed automatically to ${longDay(renews)}` });
  }
  return next;
}

async function readContracts() {
  const { contracts } = await ready();
  const settled = contracts.map(settleContract);
  if (settled.some((c, i) => c !== contracts[i])) contractStore.write(settled);
  return settled;
}

function findContract(id: string): StoredContract {
  const found = (contractStore.read() ?? []).find((c) => c.id === id);
  if (!found) throw new Error("That contract no longer exists.");
  return settleContract(found);
}

function saveContract(id: string, change: (c: StoredContract) => StoredContract): StoredContract {
  const next = change(findContract(id));
  contractStore.update((all) => (all ?? []).map((c) => (c.id === id ? next : c)));
  return next;
}

function contractRow(c: StoredContract): ContractRow {
  const plan = c.items.find((i) => i.kind === "plan");
  return {
    autoRenew: c.autoRenew,
    billing: c.billing,
    client: c.client,
    clientId: c.clientId,
    endsOn: c.endsOn,
    id: c.id,
    location: c.location,
    logo: c.logo,
    monthly: monthly(c.items),
    name: c.name,
    number: c.number,
    owner: c.owner,
    plan: c.plan,
    renews: c.renews,
    seats: plan?.qty ?? 0,
    signed: { done: c.signers.filter((s) => s.status === "signed").length, total: c.signers.length },
    signer: c.signer.name,
    start: c.start,
    status: contractStatus(c),
    termMonths: c.termMonths,
    ...(c.quoteId && { quoteId: c.quoteId }),
    ...(c.leadId && { leadId: c.leadId }),
  };
}

/** The contract a client works under now: the live one that started last. Its client's invoices and payments are its own. */
function primaryFor(clientId: string, all: readonly StoredContract[]) {
  return all.filter((c) => c.clientId === clientId && contractStatus(c) !== "ended" && c.status !== "draft").toSorted((a, b) => b.start.localeCompare(a.start))[0];
}

/** The signed-in person, the way a backend would know who made a change. */
async function me() {
  return (await clientsService.list()).you;
}

/** Tells the inbox when the last signer will have signed, or takes it back when no one is left to sign. */
async function postSigned(c: StoredContract) {
  const key = `contracts:signed:${c.id}`;
  const waiting = c.signers.filter((s) => s.status !== "signed" && s.signAt);
  const last = waiting.toSorted((a, b) => (a.signAt ?? "").localeCompare(b.signAt ?? "")).at(-1);
  if (!last || c.signers.some((s) => s.status !== "signed" && !s.signAt)) {
    await inboxService.withdraw(key);
    return;
  }
  await inboxService.post({ at: last.signAt, href: contractHref(c.id, "signers"), icon: "kept", key, module: "contracts", text: `signed ${c.number}`, who: last.name, workspace: workspaceAt(c.location) });
}

/** Has the mock's signers open and sign in order, a step apart, starting after `from`. */
function schedule(signers: StoredSigner[], from = Date.now()): StoredSigner[] {
  let step = 0;
  return signers.map((s) => {
    if (s.status === "signed" || s.status === "waiting") return s;
    step++;
    return { ...s, signAt: new Date(from + SIGN_STEP_MS * step * 2).toISOString(), viewAt: new Date(from + SIGN_STEP_MS * (step * 2 - 1)).toISOString() };
  });
}

const whoOf = (who: string | undefined, you: string) => (who && who === you ? "You" : who);
const startOfDay = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
function dayLabel(time: string) {
  const then = new Date(time);
  const ago = Math.round((startOfDay(new Date()) - startOfDay(then)) / DAY);
  if (ago === 0) return "Today";
  if (ago === 1) return "Yesterday";
  return then.toLocaleDateString("en-US", { day: "numeric", month: "short", ...(then.getFullYear() !== new Date().getFullYear() && { year: "numeric" }) });
}
const clockOf = (time: string) => new Date(time).toLocaleTimeString("en-GB", { hour: "2-digit", hour12: false, minute: "2-digit" });
const activityOf = (a: StoredActivity, you: string): ContractActivity => {
  const who = whoOf(a.who, you);
  return { day: dayLabel(a.at), id: a.id, kind: a.kind, text: a.text, time: clockOf(a.at), ...(who && { who }) };
};

/** What finance and the client's account show for this contract: invoices since it started, and money in by month. */
async function moneyFor(c: StoredContract, all: readonly StoredContract[]) {
  const empty = { billed: [] as string[], invoices: [] as ContractInvoice[], payments: MONTHS.map((month) => ({ amount: 0, month })) };
  if (primaryFor(c.clientId, all)?.id !== c.id) return empty;
  const [detail, kept] = await Promise.all([clientsService.get(c.clientId), financeService.invoiceList()]);
  const keptIds = new Set(kept.invoices.map((i) => i.id));
  const fromClient: ContractInvoice[] = (detail?.record.invoices ?? [])
    .filter((i) => i.issued >= c.start)
    .map((i) => ({ amount: i.amount, due: i.due, id: i.id, issued: i.issued, number: i.number, status: i.status, ...((i.reminded || c.reminded.includes(i.id)) && { reminded: true }) }));
  // Invoices finance made for the client since, that the client's account doesn't list yet.
  const numbers = new Set(fromClient.map((i) => i.number));
  const fromFinance: ContractInvoice[] = kept.invoices
    .filter((i) => i.member === c.client && i.kind === "invoice" && i.status !== "void" && i.number && !numbers.has(i.number) && (i.issued ?? TODAY) >= c.start)
    .map((i) => ({
      amount: i.amount,
      due: i.due ?? i.issued ?? TODAY,
      id: i.id,
      issued: i.issued ?? TODAY,
      number: i.number,
      status: i.status === "paid" ? "paid" : i.status === "overdue" ? "late" : i.status === "draft" || i.status === "scheduled" ? "draft" : "open",
      ...(c.reminded.includes(i.id) && { reminded: true }),
    }));
  const invoices = [...fromClient, ...fromFinance];
  return { billed: invoices.filter((i) => keptIds.has(i.id)).map((i) => i.id), invoices, payments: detail?.record.payments ?? empty.payments };
}

/** A contract as a one-page PDF: parties, term, lines and signatures. */
function contractPdf(c: StoredContract): Blob {
  const lines: PdfLine[] = [
    { bold: true, size: 18, text: c.number, y: 72 },
    { size: 11, text: c.name, y: 94 },
    { text: `${COMPANY} and ${c.client}`, y: 124 },
    { text: `${longDay(c.start)} to ${longDay(c.endsOn ?? c.renews)} · ${c.termMonths} months · billed ${c.billing}`, y: 140 },
    { text: `Notice: ${c.noticeDays} days · ${c.autoRenew ? "Renews automatically" : "Does not renew automatically"}`, y: 156 },
    ...(clauseText(c).length ? [{ text: clauseText(c).join(" · "), y: 172 }] : []),
    { bold: true, text: "Lines", y: 200 },
  ];
  let y = 218;
  for (const i of c.items) {
    lines.push({ text: `${i.name} · ${i.qty} ${i.unit}${i.qty === 1 ? "" : "s"} × ${euro(i.price)}`, y }, { right: true, text: euro(i.qty * i.price), x: 539, y });
    y += 16;
  }
  lines.push({ bold: true, text: "A month", y: y + 6 }, { bold: true, right: true, text: euro(monthly(c.items)), x: 539, y: y + 6 });
  y += 44;
  lines.push({ bold: true, text: "Signatures", y });
  for (const s of c.signers) {
    y += 16;
    lines.push({ text: `${s.name}, ${s.role || (s.side === "us" ? COMPANY : c.client)} · ${s.status === "signed" ? `signed ${s.at ?? ""}` : "not signed yet"}`, y });
  }
  return pdfOf(lines, `${c.number} ${c.name}`);
}

/** Starting lines for a new contract: the quote's, or the client's plan for its seats. */
function itemsFrom(quote: StoredQuote | undefined, client: ClientOption, products: readonly PriceListProduct[]): ContractLineItem[] {
  if (quote?.draft) {
    // The recommended option, at the prices agreed and after the quote's discount and billing.
    const { kept, factor } = draftTotals(quote.draft, products);
    const plan = kept.filter(isPlanLine(products));
    const ordered = [...plan.slice(0, 1), ...kept.filter((l) => !plan.slice(0, 1).includes(l))];
    return ordered.map((l, i) => ({ id: `l-${l.id}`, kind: i === 0 && plan.length ? "plan" : "addon", list: l.listPrice, name: l.name, price: Math.round(l.price * factor), qty: l.quantity, unit: l.unit }));
  }
  if (quote) {
    const { catalog } = figures(quote, products);
    const on = catalog.filter((l) => quote.lines.some((x) => x.id === l.id));
    const isPlan = (l: QuoteLine) => l.unit === "seat" || products.some((p) => p.id === l.id && p.kind === "plan");
    const ordered = [...on.filter(isPlan).slice(0, 1), ...on.filter((l) => !isPlan(l))];
    return ordered.map((l, i) => ({ id: `l-${l.id}`, kind: i === 0 && isPlan(l) ? "plan" : "addon", list: l.price, name: l.name, price: Math.round(l.price * (1 - QUOTE_DISCOUNT)), qty: l.quantity, unit: l.unit }));
  }
  const product = products.find((p) => p.kind === "plan" && p.name === client.plan);
  const list = product ? priceAt(product, client.location) : undefined;
  const perSeat = client.mrr > 0 ? Math.round(client.mrr / Math.max(1, client.seats)) : Math.round((list ?? 400) * (1 - QUOTE_DISCOUNT));
  return [{ id: "l-plan", kind: "plan", name: client.plan, price: perSeat, qty: Math.max(1, client.seats), unit: client.plan === "Virtual office" ? "address" : "seat", ...(list && { list }) }];
}

/** The terms a contract can run for, and what committing that long takes off. */
const TERMS = [
  { discount: 0, months: 12 },
  { discount: 0.08, months: 24 },
  { discount: 0.15, months: 36 },
];
const MAX_SEATS = 500;
const addonUnit = (id: string) => (id === "a-parking" ? "space" : id === "a-locker" ? "locker" : id === "a-credits" ? "pack" : "mailbox");
const builderPlans = (products: readonly PriceListProduct[], location: string) => sellable(products, location).filter((p) => p.kind === "plan" && p.unit === "seat-month");
const builderAddons = (products: readonly PriceListProduct[], location: string) => sellable(products, location).filter((p) => p.kind === "addon");

/** A plan the builder offers, with what a seat costs on it now and its list price. */
interface OfferedPlan {
  id: string;
  name: string;
  perSeat: number;
  list: number;
  note: string;
}

/**
 * The plans the builder offers: every seat plan on sale at the location at
 * its list price, except the quote's (or the client's) own plan, which is
 * offered at the price agreed, even when the price list doesn't sell it.
 */
function offeredPlans(client: ClientOption, quote: StoredQuote | undefined, products: readonly PriceListProduct[]): OfferedPlan[] {
  const current = itemsFrom(quote, client, products).find((i) => i.kind === "plan");
  const note = quote ? "Quoted" : "Their plan now";
  const sold: OfferedPlan[] = builderPlans(products, client.location).map((p) => {
    const list = priceAt(p, client.location);
    const own = current?.name === p.name;
    return { id: p.id, list, name: p.name, note: own ? note : "", perSeat: own && current ? current.price : list };
  });
  if (current && !sold.some((p) => p.name === current.name)) sold.unshift({ id: planId(current.name), list: current.list ?? current.price, name: current.name, note, perSeat: current.price });
  return sold;
}

/** The builder's first draft: the quote's lines or the client's plan and seats, for a year, nothing added. */
function draftFrom(client: ClientOption, quote: StoredQuote | undefined, products: readonly PriceListProduct[]): ContractDraft {
  const items = itemsFrom(quote, client, products);
  const plans = offeredPlans(client, quote, products);
  const plan = items.find((i) => i.kind === "plan");
  const extras: Record<string, number> = {};
  for (const a of builderAddons(products, client.location)) {
    const line = items.find((i) => i.id === `l-${a.id}`);
    if (line) extras[a.id] = line.qty;
  }
  return {
    breakClause: false,
    extras,
    freeMonth: false,
    growth: [],
    noticeMonths: (plan?.qty ?? client.seats) >= 10 ? 2 : 1,
    plan: (plans.find((p) => p.name === plan?.name) ?? plans[0])?.id ?? "",
    priceRise: "3",
    seats: Math.max(1, Math.min(MAX_SEATS, plan?.qty ?? client.seats)),
    term: 12,
  };
}

function builderFor(client: ClientOption, quote: StoredQuote | undefined, products: readonly PriceListProduct[], start: string, owner: string, saved: ContractDraft | null) {
  const plans = offeredPlans(client, quote, products);
  const draft = saved && plans.some((p) => p.id === saved.plan) ? saved : draftFrom(client, quote, products);
  const first = Number(start.slice(5, 7)) - 1;
  return {
    addons: builderAddons(products, client.location).map((p) => ({ id: p.id, name: p.name, price: priceAt(p, client.location), unit: addonUnit(p.id) })),
    approver: APPROVER,
    currency: "€",
    customer: client.name,
    initialDraft: draft,
    initialPlan: draft.plan,
    location: client.location,
    months: [...MONTHS.slice(first), ...MONTHS.slice(0, first)],
    plans: plans.map(({ id, name, note, perSeat }) => ({ id, name, note, perSeat })),
    seats: draft.seats,
    signers: [
      { name: owner, role: `${COMPANY}, ${client.location}` },
      { name: client.contact?.name ?? client.name, role: client.name },
    ],
    start: longDay(start),
    terms: TERMS,
  };
}

/** The builder's draft, checked against the plans it offers and what the location sells. */
function checkContractDraft(d: ContractDraft, plans: readonly OfferedPlan[], products: readonly PriceListProduct[], location: string) {
  const plan = plans.find((p) => p.id === d.plan);
  if (!plan) throw new Error(`Pick a plan on sale at ${location}.`);
  const term = TERMS.find((t) => t.months === d.term);
  if (!term) throw new Error("Pick a term of 12, 24 or 36 months.");
  const seatsOk = (n: number) => Number.isInteger(n) && n >= 1 && n <= MAX_SEATS;
  if (!seatsOk(d.seats)) throw new Error(`Seats run from 1 to ${MAX_SEATS}.`);
  if (d.growth.length > 3) throw new Error("A contract grows in up to three steps.");
  if (d.growth.some((g) => !seatsOk(g.seats) || !Number.isInteger(g.at) || g.at < 1)) throw new Error("A growth step adds seats from a later month.");
  const addons = builderAddons(products, location);
  for (const [id, qty] of Object.entries(d.extras)) {
    if (qty && !addons.some((a) => a.id === id)) throw new Error(`That extra isn't on sale at ${location}.`);
    if (!Number.isInteger(qty) || qty < 0 || qty > 100) throw new Error("Extras run from 0 to 100.");
  }
  if (![1, 2, 3].includes(d.noticeMonths)) throw new Error("Notice is one to three months.");
  return { addons, plan, term };
}

/**
 * The lines a builder's draft signs up for, and the amendments that grow
 * it: each growth step adds seats from its month, and the yearly rise lifts
 * the seat price from each anniversary.
 */
function contractFromDraft(d: ContractDraft, plans: readonly OfferedPlan[], products: readonly PriceListProduct[], location: string, start: string) {
  const { addons, plan, term } = checkContractDraft(d, plans, products, location);
  const extras: ContractLineItem[] = addons.filter((a) => (d.extras[a.id] ?? 0) > 0).map((a) => ({ id: `l-${a.id}`, kind: "addon", list: priceAt(a, location), name: a.name, price: priceAt(a, location), qty: d.extras[a.id] ?? 0, unit: addonUnit(a.id) }));
  const linesAt = (month: number): ContractLineItem[] => {
    const seats = d.seats + d.growth.filter((g) => g.at <= month && g.at < d.term).reduce((n, g) => n + g.seats, 0);
    const rise = d.priceRise === "3" ? 1.03 ** Math.floor(month / 12) : 1;
    return [{ id: "l-plan", kind: "plan", list: plan.list, name: plan.name, price: Math.round(plan.perSeat * (1 - term.discount) * rise), qty: Math.min(MAX_SEATS, seats), unit: "seat" }, ...extras];
  };
  const months = [...new Set([...d.growth.map((g) => g.at), ...(d.priceRise === "3" ? [12, 24] : [])])].filter((m) => m >= 1 && m < d.term).toSorted((a, b) => a - b);
  const pending: ContractAmendment[] = months.map((m) => ({ effective: addMonths(start, m), id: `am-${m}-${Date.now().toString(36).slice(-4)}`, items: linesAt(m) }));
  return { items: linesAt(0), pending, plan: plan.name };
}

/** The clauses a contract carries beyond its lines, in a few words. */
function clauseText(c: StoredContract) {
  const k = c.clauses;
  if (!k) return [];
  return [k.freeMonth && "First month free", k.priceRise === "locked" ? "Price locked" : "3% rise each year", k.breakClause && c.termMonths > 12 && "Break after the first year"].filter((x): x is string => !!x);
}

/** The first of next month: when a new contract usually starts. */
const nextFirst = () => addMonths(`${TODAY.slice(0, 7)}-01`, 1);

/** Tells the inbox about contracts that end soon, once each. */
async function noticeEnding(all: readonly StoredContract[]) {
  const told = new Set(noticed.read());
  const soon = all.filter((c) => {
    const status = contractStatus(c);
    const last = c.endsOn ?? c.renews;
    return status === "expiring" && !told.has(c.id) && daysBetween(TODAY, last) <= ENDING_NOTICE_DAYS && daysBetween(TODAY, last) >= 0;
  });
  if (!soon.length) return;
  noticed.write([...told, ...soon.map((c) => c.id)]);
  await each(soon, (c) => {
    const days = daysBetween(TODAY, c.endsOn ?? c.renews);
    return inboxService.post({ href: contractHref(c.id), icon: "left", key: `contracts:ending:${c.id}`, module: "contracts", text: `${c.number} for ${c.client} ${c.endsOn ? "ends" : "runs out"} ${days === 0 ? "today" : `in ${days} day${days === 1 ? "" : "s"}`}`, workspace: workspaceAt(c.location) });
  });
}

/** Neighbours in the list's order, newest first. */
function neighbours<T extends { id: string; number: string }>(all: readonly T[], id: string, order: (a: T, b: T) => number = byNumberDesc) {
  const sorted = all.toSorted(order);
  const i = sorted.findIndex((x) => x.id === id);
  const prev = sorted[i - 1];
  const next = sorted[i + 1];
  return { next: next && { id: next.id, number: next.number }, prev: prev && { id: prev.id, number: prev.number } };
}

export const contractsService: ContractsService = {
  /* ----- quotes ----- */
  quotes: async () => {
    await latency();
    const [all, prices, list] = await Promise.all([readQuotes(), financeService.priceList(), clientsService.list()]);
    return {
      currency: CURRENCY,
      locations: list.locations,
      memory: quoteMemory.read(),
      rows: all.map((q) => quoteRow(q, prices.products)).toSorted(byNewest),
      staff: list.staff,
      today: TODAY,
      views: quoteViews.read(),
    };
  },
  quote: async (id) => {
    await latency();
    const all = await readQuotes();
    const found = all.find((q) => q.id === id);
    if (!found) return null;
    const [prices, { clients }] = await Promise.all([financeService.priceList(), forClient(found.clientId, null)]);
    const contract = found.contractId ? (contractStore.read() ?? []).find((c) => c.id === found.contractId) : undefined;
    const lead = found.leadId ? await leadForQuote(found.leadId) : null;
    return {
      clients,
      composer: composerFor(found, prices.products),
      quote: quoteRow(found, prices.products),
      ...neighbours(all, id, byNewest),
      ...(contract && { contract: { id: contract.id, number: contract.number } }),
      ...(lead && { lead: { id: lead.id, name: lead.name } }),
    };
  },
  quoteDraft: async ({ clientId, leadId }) => {
    await latency();
    const all = await readQuotes();
    const lead = leadId ? await leadForQuote(leadId) : null;
    const [prices, { client, clients }, you] = await Promise.all([financeService.priceList(), forClient(clientId, lead), me()]);
    const draft = draftQuote(client, lead, prices.products, nextQuoteNumber(all), you);
    return { clients, composer: composerFor(draft, prices.products), quote: null, ...(lead && { lead: { id: lead.id, name: lead.name } }) };
  },
  createQuote: async ({ clientId, leadId, send, draft, figures: f, approval }) => {
    await latency();
    const all = await readQuotes();
    const lead = leadId ? await leadForQuote(leadId) : null;
    const [prices, { client }, you] = await Promise.all([financeService.priceList(), forClient(clientId, lead), me()]);
    if (clientId && !client) throw new Error("That client no longer exists.");
    let quote = draftQuote(client, lead, prices.products, nextQuoteNumber(all), you);
    if (draft && f) {
      const kept = checkDraft(draft, f);
      quote = { ...quote, ...kept, lines: linesOf(kept.draft, prices.products, quote.location), validDays: kept.draft.validDays };
    }
    if (approval) quote = { ...quote, approval };
    if (send) {
      if (!quote.customer) throw new Error("Pick who the quote is for first.");
      if (underFloor(quote) && quote.approval !== "approved") throw new Error(`${quote.number} is under the margin floor. Ask ${APPROVER} first.`);
      quote = { ...quote, sent: TODAY, status: "sent", viewAt: new Date(Date.now() + VIEWED_AFTER_MS).toISOString() };
    }
    quoteStore.update((list) => [...(list ?? []), quote]);
    if (send) await postViewed(quote);
    return quoteRow(quote, prices.products);
  },
  setQuoteClient: async (id, clientId) => {
    await latency();
    await readQuotes();
    const q = findQuote(id);
    if (q.status !== "draft") throw new Error(`${q.number} has gone out. Start a new version to change who it's for.`);
    const [prices, { client }] = await Promise.all([financeService.priceList(), forClient(clientId, null)]);
    if (!client) throw new Error("That client no longer exists.");
    // Prices follow the client's location; the plan follows the client unless the quote already has its own.
    const lines = q.lines.length ? q.lines.filter((l) => sellable(prices.products, client.location).some((p) => p.id === l.id) || l.name) : startingLines(client, prices.products, client.location);
    const draft = q.draft && repriced(q.draft, prices.products, client.location);
    const kept = draft?.options.some((o) => o.lines.length) ? draft : undefined;
    const base: StoredQuote = { ...q, clientId: client.id, contact: client.contact?.name ?? "", customer: client.name, draft: kept, lines: lines.length ? lines : startingLines(client, prices.products, client.location), location: client.location, logo: client.logo };
    const next: StoredQuote = kept ? { ...base, lines: linesOf(kept, prices.products, client.location) } : { ...base, figures: undefined };
    saveQuotes([next]);
    return quoteRow(next, prices.products);
  },
  saveQuoteDraft: async (id, draft, f) => {
    await latency();
    await readQuotes();
    const q = findQuote(id);
    const kept = checkDraft(draft, f);
    const prices = await financeService.priceList();
    const next: StoredQuote = q.status === "draft" ? { ...q, ...kept, lines: linesOf(kept.draft, prices.products, q.location), validDays: kept.draft.validDays } : { ...q, edits: kept };
    saveQuotes([next]);
    return quoteRow(next, prices.products);
  },
  unsendQuote: async (id) => {
    await latency();
    await readQuotes();
    const q = findQuote(id);
    if (q.status !== "sent" && q.status !== "viewed") throw new Error(q.status === "draft" ? `${q.number} hasn't gone out.` : `${q.number} already has an answer.`);
    lastStatus.delete(id);
    // Under the floor it goes back approved, the way the composer shows it.
    const next: StoredQuote = { ...q, approval: underFloor(q) ? "approved" : undefined, edits: undefined, sent: undefined, status: "draft", viewAt: undefined };
    saveQuotes([next]);
    await inboxService.withdraw(`contracts:quote-viewed:${id}`);
    const prices = await financeService.priceList();
    return quoteRow(next, prices.products);
  },
  askApproval: async (id) => {
    await latency();
    await readQuotes();
    const q = findQuote(id);
    if (q.status !== "draft") throw new Error(`${q.number} has gone out.`);
    const next: StoredQuote = { ...q, approval: q.approval === "approved" ? "approved" : "asked" };
    saveQuotes([next]);
    const prices = await financeService.priceList();
    return quoteRow(next, prices.products);
  },
  approveQuote: async (id) => {
    await latency();
    await readQuotes();
    const q = findQuote(id);
    if (q.approval !== "asked") return quoteRow(q, (await financeService.priceList()).products);
    const next: StoredQuote = { ...q, approval: "approved" };
    saveQuotes([next]);
    await inboxService.post({ href: quoteHref(id), icon: "kept", key: `contracts:quote-approved:${id}:${q.version}`, module: "contracts", read: true, text: `approved ${q.number} for ${q.customer || "a new client"}`, who: APPROVER, workspace: workspaceAt(q.location) });
    const prices = await financeService.priceList();
    return quoteRow(next, prices.products);
  },
  sendQuotes: async (ids) => {
    await latency();
    await readQuotes();
    const picked = ids.map(findQuote);
    const late = picked.find((q) => q.status !== "draft");
    if (late) throw new Error(`${late.number} has already gone out.`);
    const nameless = picked.find((q) => !q.customer);
    if (nameless) throw new Error(`Pick who ${nameless.number} is for first.`);
    const waiting = picked.find((q) => underFloor(q) && q.approval !== "approved");
    if (waiting) throw new Error(`${waiting.number} is under the margin floor. Ask ${APPROVER} first.`);
    const at = Date.now();
    const next = picked.map((q, i) => {
      lastStatus.set(q.id, snapshot(q));
      return { ...q, sent: TODAY, status: "sent" as const, viewAt: new Date(at + VIEWED_AFTER_MS + i * 20_000).toISOString() };
    });
    saveQuotes(next);
    await each(next, postViewed);
    const prices = await financeService.priceList();
    return next.map((q) => quoteRow(q, prices.products));
  },
  decideQuotes: async (ids, answer) => {
    await latency();
    await readQuotes();
    const picked = ids.map(findQuote);
    const wrong = picked.find((q) => q.status !== "sent" && q.status !== "viewed");
    if (wrong) throw new Error(wrong.status === "draft" ? `${wrong.number} hasn't been sent yet.` : `${wrong.number} already has an answer.`);
    const next = picked.map((q) => {
      lastStatus.set(q.id, snapshot(q));
      return { ...q, decided: TODAY, status: answer };
    });
    saveQuotes(next);
    await each(next, async (q) => {
      // An answer before the contact's open was due means it won't come now.
      if (q.viewAt && q.viewAt > nowIso()) await inboxService.withdraw(`contracts:quote-viewed:${q.id}`);
      if (answer === "accepted") await inboxService.post({ href: quoteHref(q.id), icon: "kept", key: `contracts:quote-accepted:${q.id}`, module: "contracts", read: true, text: `You marked ${q.number} for ${q.customer} accepted`, workspace: workspaceAt(q.location) });
    });
    const prices = await financeService.priceList();
    return next.map((q) => quoteRow(q, prices.products));
  },
  reviseQuote: async (id) => {
    await latency();
    await readQuotes();
    const q = findQuote(id);
    if (q.status === "draft") throw new Error(`${q.number} is still a draft.`);
    if (q.status === "accepted") throw new Error(`${q.number} is accepted. Duplicate it to change it.`);
    lastStatus.set(q.id, snapshot(q));
    const prices = await financeService.priceList();
    const edited = q.edits ? { draft: q.edits.draft, figures: q.edits.figures, lines: linesOf(q.edits.draft, prices.products, q.location), validDays: q.edits.draft.validDays } : {};
    const next: StoredQuote = { ...q, ...edited, approval: undefined, created: TODAY, decided: undefined, edits: undefined, sent: undefined, status: "draft", version: q.version + 1, viewAt: undefined };
    saveQuotes([next]);
    // A new version before the contact's open was due means it won't come now.
    if (q.viewAt && q.viewAt > nowIso()) await inboxService.withdraw(`contracts:quote-viewed:${q.id}`);
    return quoteRow(next, prices.products);
  },
  undoQuotes: async (ids) => {
    await latency();
    await readQuotes();
    const next = ids.map((id) => {
      const q = findQuote(id);
      const before = lastStatus.get(id);
      if (!before) throw new Error(`${q.number} can't move back now.`);
      lastStatus.delete(id);
      return { ...q, ...before };
    });
    saveQuotes(next);
    await each(next, async (q) => {
      await inboxService.withdraw(`contracts:quote-accepted:${q.id}`);
      if (q.status === "draft") await inboxService.withdraw(`contracts:quote-viewed:${q.id}`);
      else if (q.viewAt && q.viewAt > nowIso()) await postViewed(q);
    });
    const prices = await financeService.priceList();
    return next.map((q) => quoteRow(q, prices.products));
  },
  duplicateQuote: async (id) => {
    await latency();
    const all = await readQuotes();
    const q = findQuote(id);
    const n = nextQuoteNumber(all);
    const copy: StoredQuote = { ...q, approval: undefined, contractId: undefined, created: TODAY, decided: undefined, edits: undefined, id: `q-${n}`, number: `Q-${n}`, owner: await me(), sent: undefined, status: "draft", version: 1, viewAt: undefined };
    quoteStore.update((list) => [...(list ?? []), copy]);
    const prices = await financeService.priceList();
    return quoteRow(copy, prices.products);
  },
  deleteQuotes: async (ids) => {
    await latency();
    await readQuotes();
    const picked = ids.map(findQuote);
    const gone = picked.find((q) => q.status !== "draft");
    if (gone) throw new Error(`${gone.number} has gone out. Only drafts can be deleted.`);
    quoteBin.update((bin) => [...bin.filter((b) => !ids.includes(b.id)), ...picked].slice(-50));
    quoteStore.update((list) => (list ?? []).filter((q) => !ids.includes(q.id)));
  },
  restoreQuotes: async (ids) => {
    await latency();
    await readQuotes();
    const back = quoteBin.read().filter((q) => ids.includes(q.id));
    if (back.length !== ids.length) throw new Error("Those drafts can't be brought back.");
    quoteBin.update((bin) => bin.filter((q) => !ids.includes(q.id)));
    quoteStore.update((list) => [...(list ?? []).filter((q) => !ids.includes(q.id)), ...back]);
    const prices = await financeService.priceList();
    return back.map((q) => quoteRow(q, prices.products));
  },
  changeQuotes: async (changes) => {
    await latency();
    await readQuotes();
    const { staff } = await clientsService.list();
    const next = changes.map(({ id, patch }) => {
      const q = findQuote(id);
      if (patch.status !== undefined) throw new Error("Send, answer or revise a quote to move it.");
      if (patch.owner !== undefined) checkOwner(patch.owner, staff);
      return { ...q, owner: patch.owner ?? q.owner };
    });
    saveQuotes(next);
    const prices = await financeService.priceList();
    return next.map((q) => quoteRow(q, prices.products));
  },
  saveQuoteViews: async (list) => {
    await latency();
    quoteViews.write(checkViews(list));
  },
  rememberQuotes: async (memory) => {
    await latency();
    quoteMemory.write(checkMemory(memory));
  },
  quotesForLead: async (leadId) => (await contractsService.quotesByLead())[leadId] ?? [],
  quotesByLead: async () => {
    await latency();
    const [all, prices] = await Promise.all([readQuotes(), financeService.priceList()]);
    const out: Record<string, LeadQuoteSummary[]> = {};
    // Newest first; the record orders them by where they stand.
    for (const q of all.filter((x) => x.leadId).toSorted(byNewest)) {
      const r = quoteRow(q, prices.products);
      (out[q.leadId as string] ??= []).push({ expires: r.expires, id: r.id, monthly: r.monthly, number: r.number, plan: r.plan, seats: r.seats, status: r.status, ...(r.sent && { sent: r.sent }) });
    }
    return out;
  },

  /* ----- contracts ----- */
  contracts: async () => {
    await latency();
    const [all, list] = await Promise.all([readContracts(), clientsService.list()]);
    await noticeEnding(all);
    return {
      currency: CURRENCY,
      locations: list.locations,
      memory: contractMemory.read(),
      rows: all.map(contractRow).toSorted(byNumberDesc),
      staff: list.staff,
      today: TODAY,
      views: contractViews.read(),
    };
  },
  contract: async (id) => {
    await latency();
    const all = await readContracts();
    const c = all.find((x) => x.id === id);
    if (!c) return null;
    const [money, list, prices] = await Promise.all([moneyFor(c, all), clientsService.list(), financeService.priceList()]);
    const you = list.you;
    const plans = [...new Set([...sellable(prices.products, c.location).filter((p) => p.kind === "plan").map((p) => p.name), c.plan])];
    return {
      billed: money.billed,
      contract: contractRow(c),
      ...neighbours(all, id),
      record: {
        activity: c.activity.map((a) => activityOf(a, you)),
        addons: sellable(prices.products, c.location)
          .filter((p) => p.kind === "addon")
          .map((p) => ({ id: p.id, name: p.name, price: priceAt(p, c.location), unit: p.id === "a-parking" ? "space" : p.id === "a-locker" ? "locker" : p.id === "a-credits" ? "pack" : "mailbox" })),
        autoRenew: c.autoRenew,
        billing: c.billing,
        client: { logo: c.logo, name: c.client },
        company: COMPANY,
        contacts: c.contacts,
        currency: CURRENCY,
        endsOn: c.endsOn,
        invoices: money.invoices,
        items: c.items,
        me: you,
        name: c.name,
        noticeDays: c.noticeDays,
        number: c.number,
        owner: c.owner,
        owners: list.staff,
        payments: money.payments,
        pending: c.pending,
        plan: c.plan,
        plans,
        renews: c.renews,
        signer: c.signer,
        signers: c.signers.map(({ viewAt: _v, signAt: _s, ...s }) => s),
        start: c.start,
        status: contractStatus(c),
        termMonths: c.termMonths,
        today: TODAY,
        ...(c.lead && { lead: c.lead }),
      },
    };
  },
  contractDraft: async ({ quoteId, clientId }) => {
    await latency();
    await readQuotes();
    const quote = quoteId ? (quoteStore.read() ?? []).find((q) => q.id === quoteId) : undefined;
    const [prices, { client, clients }, you] = await Promise.all([financeService.priceList(), forClient(quote?.clientId ?? clientId ?? null, null), me()]);
    const start = nextFirst();
    const saved = client ? draftStore({ clientId: client.id, quoteId: quote?.id }).read() : null;
    return {
      builder: client ? builderFor(client, quote, prices.products, start, you, saved) : null,
      client,
      clientFixed: !!quote?.clientId,
      clients,
      start,
      today: TODAY,
      ...(quote && { quote: { id: quote.id, number: quote.number, status: quoteStatus(quote), ...(quote.contractId && { contractId: quote.contractId }) } }),
    };
  },
  saveContractDraft: async (from, draft) => {
    await latency();
    await readQuotes();
    const quote = from.quoteId ? (quoteStore.read() ?? []).find((q) => q.id === from.quoteId) : undefined;
    const [prices, { client }] = await Promise.all([financeService.priceList(), forClient(quote?.clientId ?? from.clientId ?? null, null)]);
    if (!client) throw new Error("Pick a client for the contract.");
    checkContractDraft(draft, offeredPlans(client, quote, prices.products), prices.products, client.location);
    draftStore({ clientId: client.id, quoteId: from.quoteId }).write(draft);
  },
  createContract: async ({ clientId, quoteId, start, draft }) => {
    await latency();
    const all = await readContracts();
    await readQuotes();
    const [prices, { client }, you] = await Promise.all([financeService.priceList(), forClient(clientId, null), me()]);
    if (!client) throw new Error("Pick a client for the contract.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || start < TODAY) throw new Error("Pick a start date from today on.");
    const quote = quoteId ? (quoteStore.read() ?? []).find((q) => q.id === quoteId) : undefined;
    if (quoteId && !quote) throw new Error("That quote no longer exists.");
    if (quote && quoteStatus(quote) !== "accepted") throw new Error(`${quote.number} hasn't been accepted.`);
    if (quote?.contractId && all.some((c) => c.id === quote.contractId)) throw new Error(`${quote.number} is already a contract.`);
    if (quote?.clientId && quote.clientId !== client.id) throw new Error(`${quote.number} is for ${quote.customer}.`);
    const n = all.reduce((top, c) => Math.max(top, Number(c.number.replace(/\D/g, "")) || 0), 2017) + 1;
    const id = `ct-${n}-${Date.now().toString(36).slice(-3)}`;
    const built = draft ? contractFromDraft(draft, offeredPlans(client, quote, prices.products), prices.products, client.location, start) : null;
    const items = built?.items ?? itemsFrom(quote, client, prices.products);
    const plan = built?.plan ?? items.find((i) => i.kind === "plan")?.name ?? client.plan;
    const detail = await clientsService.get(client.id);
    const contacts = (detail?.record.contacts ?? []).toSorted((a, b) => Number(!!b.main) - Number(!!a.main)).map((p) => ({ email: p.email, name: p.name }));
    const signer = contacts[0] ?? (client.contact ? { email: client.contact.email, name: client.contact.name } : { email: "", name: client.name });
    const term = draft?.term ?? 12;
    const contract: StoredContract = {
      activity: [{ at: nowIso(), id: freshId("a"), kind: "change", text: quote ? `Drafted from ${quote.number}` : "Drafted", who: you }],
      ...(draft && { clauses: { breakClause: draft.breakClause, freeMonth: draft.freeMonth, priceRise: draft.priceRise } }),
      applied: [],
      autoRenew: true,
      billing: "monthly",
      client: client.name,
      clientId: client.id,
      contacts,
      endReason: null,
      endsOn: null,
      id,
      items,
      location: client.location,
      logo: client.logo,
      name: `${plan}, ${client.location}`,
      noticeDays: draft ? draft.noticeMonths * 30 : client.seats >= 10 ? 60 : 30,
      number: `CT-${n}`,
      owner: you,
      pending: built?.pending ?? [],
      plan,
      reminded: [],
      renews: addMonths(start, term),
      signer,
      signers: [
        { email: staffEmail(you), id: freshId("s"), name: you, role: staffRole(you), side: "us", status: "waiting" },
        ...(signer.email ? [{ email: signer.email, id: freshId("s"), name: signer.name, role: client.name, side: "client" as const, status: "waiting" as const }] : []),
      ],
      start,
      status: "draft",
      termMonths: term,
      ...(quote && { quoteId: quote.id }),
      ...(quote?.leadId && { leadId: quote.leadId }),
    };
    if (quote?.leadId) {
      const lead = await leadForQuote(quote.leadId);
      if (lead) contract.lead = lead.name;
    }
    contractStore.update((list) => [...(list ?? []), contract]);
    // The builder's draft is the contract now.
    draftStore({ clientId: client.id, quoteId: quote?.id }).reset();
    // A quote for a lead that wasn't a client yet is for the client picked now.
    if (quote) saveQuotes([{ ...quote, contractId: id, ...(!quote.clientId && { clientId: client.id, customer: client.name, logo: client.logo }) }]);
    return contractRow(contract);
  },
  discardContract: async (id) => {
    await latency();
    await readContracts();
    const c = findContract(id);
    if (c.status !== "draft" && c.status !== "awaiting") throw new Error(`${c.number} is signed. End it from its record.`);
    if (c.signers.some((s) => s.side === "client" && s.status === "signed")) throw new Error(`${c.client} has signed ${c.number}.`);
    contractStore.update((all) => (all ?? []).filter((x) => x.id !== id));
    await inboxService.withdraw(`contracts:signed:${id}`);
    if (c.quoteId) {
      const q = (quoteStore.read() ?? []).find((x) => x.id === c.quoteId);
      if (q?.contractId === id) saveQuotes([{ ...q, contractId: undefined }]);
    }
  },
  changeContracts: async (changes) => {
    await latency();
    await readContracts();
    const { staff, you } = await clientsService.list();
    // Check every patch before keeping any, so a bulk action lands whole or not at all.
    const next = changes.map(({ id, patch }) => {
      let c = findContract(id);
      if (patch.owner !== undefined) {
        checkOwner(patch.owner, staff);
        if (patch.owner !== c.owner) c = log({ ...c, owner: patch.owner }, { kind: "change", text: `${patch.owner} owns the contract`, who: you });
      }
      if (patch.autoRenew !== undefined && patch.autoRenew !== c.autoRenew) {
        if (contractStatus(c) === "ended") throw new Error(`${c.number} has ended.`);
        if (c.endsOn && patch.autoRenew) throw new Error(`${c.number} is ending. Call the end off first.`);
        c = log({ ...c, autoRenew: patch.autoRenew }, { kind: "change", text: patch.autoRenew ? "Renews automatically" : "Auto-renew off", who: you });
      }
      if (patch.status !== undefined && patch.status !== contractStatus(c)) {
        if (patch.status === "awaiting" && c.status === "draft") {
          if (!c.signers.length) throw new Error(`${c.number} has no one to sign it.`);
          c = log({ ...c, signers: schedule(c.signers.map((s) => (s.status === "waiting" ? { ...s, status: "sent" as const } : s))), status: "awaiting" }, { kind: "signature", text: signersText(c.signers.filter((s) => s.status === "waiting").length), who: you });
        } else if (patch.status === "draft" && c.status === "awaiting" && !c.signers.some((s) => s.status === "signed" && s.side === "client")) {
          // Undo of a send: nobody at the client has signed yet.
          c = log({ ...c, signers: c.signers.map(({ viewAt: _v, signAt: _s, ...s }) => (s.status === "signed" ? s : { ...s, at: undefined, status: "waiting" as const })), status: "draft" }, { kind: "signature", text: "Signature request withdrawn", who: you });
        } else throw new Error(`${c.number} can't move to ${STATUS_LABEL[patch.status].toLowerCase()} from here.`);
      }
      return c;
    });
    const byId = new Map(next.map((c) => [c.id, c]));
    contractStore.update((all) => (all ?? []).map((c) => byId.get(c.id) ?? c));
    await each(next, postSigned);
    return next.map(contractRow);
  },
  saveContractViews: async (list) => {
    await latency();
    contractViews.write(checkViews(list));
  },
  rememberContracts: async (memory) => {
    await latency();
    contractMemory.write(checkMemory(memory));
  },

  /* ----- one contract ----- */
  update: async (id, fields) => {
    await latency();
    await readContracts();
    const { staff, you } = await clientsService.list();
    const c = findContract(id);
    let next = { ...c };
    const note = (text: string) => {
      next = log(next, { kind: "change", text, who: you });
    };
    if (fields.name !== undefined) {
      const name = clean(fields.name);
      if (!name) throw new Error("Give the contract a name.");
      if (name.length > 80) throw new Error("Keep the name under 80 characters.");
      if (name !== c.name) {
        next.name = name;
        note("Contract renamed");
      }
    }
    if (fields.plan !== undefined && fields.plan !== c.plan) {
      next.plan = fields.plan;
      next.items = next.items.map((i) => (i.kind === "plan" ? { ...i, name: fields.plan as string } : i));
      note(`Plan set to ${fields.plan}`);
    }
    if (fields.billing !== undefined && fields.billing !== c.billing) {
      if (!["monthly", "quarterly", "yearly"].includes(fields.billing)) throw new Error("Pick how it's billed.");
      next.billing = fields.billing;
      note(`Billed ${fields.billing}`);
    }
    if (fields.owner !== undefined && fields.owner !== c.owner) {
      checkOwner(fields.owner, staff);
      next.owner = fields.owner;
      note(`${fields.owner} owns the contract`);
    }
    if (fields.signer !== undefined && fields.signer !== c.signer.name) {
      const person = c.contacts.find((p) => p.name === fields.signer);
      if (!person) throw new Error(`${fields.signer} doesn't work at ${c.client}.`);
      next.signer = person;
      note(`${person.name} signs for ${c.client}`);
    }
    if (fields.autoRenew !== undefined && fields.autoRenew !== c.autoRenew) {
      next.autoRenew = fields.autoRenew;
      if (fields.endsOn === undefined) note(fields.autoRenew ? "Renews automatically" : "Auto-renew off");
    }
    if (fields.renews !== undefined || fields.termMonths !== undefined) {
      const renews = fields.renews ?? c.renews;
      const term = fields.termMonths ?? c.termMonths;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(renews)) throw new Error("That renewal date can't be read.");
      if (!Number.isInteger(term) || term < 1 || term > 120) throw new Error("A term runs from 1 to 120 months.");
      const renewed = renews > c.renews;
      next.renews = renews;
      next.termMonths = term;
      if (renewed) note(`Renewed for ${term} months, to ${longDay(renews)}`);
      else if (renews !== c.renews) note("Renewal taken back");
    }
    if (fields.endsOn !== undefined) {
      if (fields.endsOn === null) {
        // A renewal says so itself; calling the end off alone is its own line.
        if (c.endsOn && fields.renews === undefined) note("End called off");
        next.endsOn = null;
        next.endReason = null;
        await inboxService.withdraw(`contracts:ended:${id}`);
      } else {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(fields.endsOn)) throw new Error("That end date can't be read.");
        const earliest = addDays(TODAY, c.noticeDays);
        if (fields.endsOn < earliest && fields.endsOn !== c.endsOn) throw new Error(`${c.number} asks for ${c.noticeDays} days' notice: ${longDay(earliest)} at the earliest.`);
        const reason: ContractEndReason = fields.endReason ?? c.endReason ?? "other";
        next.endsOn = fields.endsOn;
        next.endReason = reason;
        next.autoRenew = false;
        note(`Ends ${longDay(fields.endsOn)} · ${END_REASON[reason]}`);
        await inboxService.post({ href: contractHref(id), icon: "left", key: `contracts:ended:${id}`, module: "contracts", read: true, text: `You ended ${c.number} for ${c.client}, last day ${longDay(fields.endsOn)}`, workspace: workspaceAt(c.location) });
      }
    }
    if (fields.status !== undefined) {
      if (!CONTRACT_STATUSES.includes(fields.status)) throw new Error("Pick a status.");
      // Expiring and ended follow from the dates; the rest is kept as said.
      if (fields.status === "draft" || fields.status === "awaiting" || fields.status === "active") next.status = fields.status;
      if (fields.status === "ended") next.status = "ended";
      if (fields.status === "expiring" && next.status === "ended") next.status = "active";
    }
    const saved = saveContract(id, () => next);
    return contractRow(saved);
  },
  changeSeats: async (id, change) => {
    await latency();
    await readContracts();
    const { you } = await clientsService.list();
    const c = findContract(id);
    const plan = c.items.find((i) => i.kind === "plan");
    if (!plan) throw new Error(`${c.number} has no plan line to seat.`);
    if (contractStatus(c) === "ended") throw new Error(`${c.number} has ended.`);
    if (!Number.isInteger(change.to) || change.to < 1 || change.to > 999) throw new Error("Seats run from 1 to 999.");
    if (plan.qty !== change.from) throw new Error(`${c.number} has ${plan.qty} seats now. Reload to see them.`);
    const text = `Seats ${change.from} → ${change.to}${change.prorated ? `, ${euro(Math.abs(change.prorated))} ${change.prorated > 0 ? "pro-rated" : "credit"}` : ""}`;
    saveContract(id, (x) => log({ ...x, items: x.items.map((i) => (i.id === plan.id ? { ...i, qty: change.to } : i)) }, { kind: "change", text, who: you }));
  },
  amend: async (id, amendment) => {
    await latency();
    await readContracts();
    const { you } = await clientsService.list();
    const c = findContract(id);
    if (contractStatus(c) === "ended") throw new Error(`${c.number} has ended.`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(amendment.effective) || amendment.effective < TODAY) throw new Error("An amendment starts from today on.");
    if (!amendment.items.some((i) => i.kind === "plan" && i.qty > 0)) throw new Error("Keep the plan on the contract.");
    if (amendment.items.some((i) => !(i.qty >= 0) || !(i.price >= 0))) throw new Error("Quantities and prices can't be below zero.");
    if (c.pending.some((a) => a.id === amendment.id)) throw new Error("That amendment is already kept.");
    if (amendment.effective <= TODAY) {
      saveContract(id, (x) => log({ ...x, applied: [...x.applied, { id: amendment.id, items: x.items }].slice(-10), items: amendment.items }, { kind: "change", text: "Line items amended", who: you }));
    } else {
      saveContract(id, (x) => log({ ...x, pending: [...x.pending, amendment].toSorted((a, b) => a.effective.localeCompare(b.effective)) }, { id: `a-am-${amendment.id}`, kind: "change", text: `Amendment from ${longDay(amendment.effective)}`, who: you }));
    }
  },
  cancelAmendment: async (id, amendmentId) => {
    await latency();
    await readContracts();
    const { you } = await clientsService.list();
    const c = findContract(id);
    const waiting = c.pending.find((a) => a.id === amendmentId);
    const applied = c.applied.find((a) => a.id === amendmentId);
    if (waiting) saveContract(id, (x) => log({ ...x, pending: x.pending.filter((a) => a.id !== amendmentId) }, { kind: "change", text: `Amendment from ${longDay(waiting.effective)} called off`, who: you }));
    else if (applied) {
      // Undo of one applied today: the lines go back, and so does its log line.
      saveContract(id, (x) => {
        const line = x.activity.findIndex((a) => a.text === "Line items amended");
        return { ...x, activity: x.activity.filter((_, i) => i !== line), applied: x.applied.filter((a) => a.id !== amendmentId), items: applied.items };
      });
    }
    else throw new Error("That amendment was already called off.");
  },
  sendForSignature: async (id) => {
    await latency();
    await readContracts();
    const { you } = await clientsService.list();
    const c = findContract(id);
    if (c.status !== "draft") throw new Error(`${c.number} has already gone out.`);
    if (!c.signers.length) throw new Error(`${c.number} has no one to sign it.`);
    const count = c.signers.filter((s) => s.status === "waiting").length;
    const next = saveContract(id, (x) => log({ ...x, signers: schedule(x.signers.map((s) => (s.status === "waiting" ? { ...s, status: "sent" as const } : s))), status: "awaiting" }, { kind: "signature", text: signersText(count), who: you }));
    await postSigned(next);
  },
  resendTo: async (id, signerId, email) => {
    await latency();
    await readContracts();
    const { you } = await clientsService.list();
    const c = findContract(id);
    const s = c.signers.find((x) => x.id === signerId);
    if (!s) throw new Error("That signer was removed.");
    if (s.status === "signed") throw new Error(`${s.name} has already signed.`);
    if (c.status !== "awaiting") throw new Error(`${c.number} isn't out for signature.`);
    const from = Date.now();
    const next = saveContract(id, (x) =>
      log(
        { ...x, signers: x.signers.map((y) => (y.id === signerId ? { ...y, signAt: new Date(from + SIGN_STEP_MS * 2).toISOString(), status: y.status === "waiting" ? "sent" : y.status, viewAt: new Date(from + SIGN_STEP_MS).toISOString() } : y)) },
        { kind: "email", text: `Contract sent again to ${email.trim() || s.email}`, who: you },
      ),
    );
    await postSigned(next);
  },
  addSigner: async (id, signer) => {
    await latency();
    await readContracts();
    const { you } = await clientsService.list();
    const c = findContract(id);
    const name = clean(signer.name);
    const email = signer.email.trim().toLowerCase();
    if (name.length < 2) throw new Error("Enter who signs.");
    if (!EMAIL.test(email)) throw new Error("Enter a valid email address.");
    if (c.signers.some((s) => s.email.toLowerCase() === email)) throw new Error(`${email} already signs ${c.number}.`);
    if (c.signers.some((s) => s.id === signer.id)) throw new Error("That signer is already added.");
    if (contractStatus(c) === "ended") throw new Error(`${c.number} has ended.`);
    const sending = c.status === "awaiting";
    const added: StoredSigner = { email, id: signer.id, name, role: clean(signer.role), side: signer.side, status: sending ? "sent" : "waiting" };
    const contacts = c.contacts.some((p) => p.email.toLowerCase() === email) || signer.side === "us" ? c.contacts : [...c.contacts, { email, name }];
    const next = saveContract(id, (x) => {
      const signers = [...x.signers, added];
      // A new signer on a contract out for signature is sent it, and signs after those before them.
      const last = Math.max(Date.now(), ...x.signers.map((s) => (s.signAt ? Date.parse(s.signAt) : 0)));
      return log({ ...x, contacts, signers: sending ? signers.map((s) => (s.id === added.id ? { ...s, signAt: new Date(last + SIGN_STEP_MS * 2).toISOString(), viewAt: new Date(last + SIGN_STEP_MS).toISOString() } : s)) : signers }, { kind: "signature", text: `${name} added as a signer${sending ? ", contract sent" : ""}`, who: you });
    });
    await postSigned(next);
  },
  removeSigner: async (id, signerId) => {
    await latency();
    await readContracts();
    const c = findContract(id);
    const s = c.signers.find((x) => x.id === signerId);
    if (!s) throw new Error("That signer was already removed.");
    if (s.status === "signed") throw new Error(`${s.name} has signed and stays on the contract.`);
    const next = saveContract(id, (x) => ({ ...x, signers: x.signers.filter((y) => y.id !== signerId) }));
    await postSigned(next);
  },
  restoreSigner: async (id, signer, index) => {
    await latency();
    await readContracts();
    const c = findContract(id);
    if (c.signers.some((s) => s.id === signer.id || s.email.toLowerCase() === signer.email.toLowerCase())) throw new Error(`${signer.name} already signs ${c.number}.`);
    const back: StoredSigner = c.status === "awaiting" && signer.status !== "signed" ? { ...signer, signAt: new Date(Date.now() + SIGN_STEP_MS * 2).toISOString(), viewAt: new Date(Date.now() + SIGN_STEP_MS).toISOString() } : signer;
    const next = saveContract(id, (x) => {
      const at = Math.max(0, Math.min(index, x.signers.length));
      return { ...x, signers: [...x.signers.slice(0, at), back, ...x.signers.slice(at)] };
    });
    await postSigned(next);
  },
  remindInvoice: async (id, invoiceId, email) => {
    await latency();
    const all = await readContracts();
    const c = findContract(id);
    const { invoices, billed } = await moneyFor(c, all);
    const inv = invoices.find((i) => i.id === invoiceId);
    if (!inv) throw new Error(`That invoice isn't under ${c.number}.`);
    if (inv.status !== "late") throw new Error(`${inv.number} isn't late.`);
    if (inv.reminded || c.reminded.includes(invoiceId)) throw new Error(`A reminder for ${inv.number} already went out.`);
    const to = email.trim().toLowerCase();
    if (!EMAIL.test(to)) throw new Error("The signer has no valid email address.");
    // The client's account sends it and logs it there; finance hears about it for its own invoices.
    const detail = await clientsService.get(c.clientId);
    const onAccount = detail?.record.invoices.some((i) => i.id === invoiceId && i.status === "late" && !i.reminded);
    if (onAccount) await clientsService.remind(c.clientId, invoiceId, to);
    else if (billed.includes(invoiceId)) await financeService.remindInvoices([invoiceId]);
    const { you } = await clientsService.list();
    saveContract(id, (x) => log({ ...x, reminded: [...x.reminded, invoiceId] }, { kind: "email", text: `Reminder for ${inv.number} sent to ${to}`, who: you }));
  },
  contractFile: async (id) => {
    await latency();
    await readContracts();
    const c = findContract(id);
    return { file: contractPdf(c), name: `${c.number}.pdf` };
  },
};
