import type { DataViewSavedView, DataViewState } from "@/components/blocks/data-view";
import type { InvoiceListActivity, InvoiceListItem, InvoiceListStatus, InvoiceListTrends } from "@/components/blocks/invoice-list";
import type { FinanceDashboardProps } from "@/components/screens/finance-dashboard";
import type { InvoiceDocument, InvoiceEditorProps, InvoiceMember, InvoiceStatus } from "@/components/screens/invoice-editor";
import type { Payment, PaymentDispute, PaymentRefund, PaymentRetry, PaymentsProps } from "@/components/screens/payments";
import type { PriceListChange, PriceListProduct } from "@/components/screens/price-list";
import type { PlanInstallment, Receivable, ReceivablesProps, ReminderTone } from "@/components/screens/receivables";
import { invoiceListTrends } from "@/demo/invoice-list";
import { financeDashboard } from "@/demo/screens/finance-dashboard";
import { invoiceEditor } from "@/demo/screens/invoice-editor";
import { memberDirectory } from "@/demo/screens/member-directory";
import { payments as paymentsDemo } from "@/demo/screens/payments";
import { receivables as receivablesDemo } from "@/demo/screens/receivables";
import { pdfOf } from "@/features/settings/invoice-pdf";
import { type InboxPost, inboxService, workspaceAt } from "@/features/shell/inbox-service";
import { createMockStore, latency } from "@/lib/mock/store";
import { demoNow, demoWallNow, localDay, realAt, wallTime } from "./clock";
import { type PriceListData, products } from "./products";
import { MORE_MEMBERS, seedInvoices } from "./seed-invoices";

export type { PriceListData } from "./products";

/** What a screen is drawn from: its props without callbacks, initial view state and styling. */
type ScreenData<P> = { [K in keyof P as K extends `on${string}` | `initial${string}` | "className" ? never : K]: P[K] };

export type PaymentsData = ScreenData<PaymentsProps>;
export type ReceivablesData = ScreenData<ReceivablesProps>;
export type RevenueData = ScreenData<FinanceDashboardProps>;
export type InvoiceDraftData = ScreenData<InvoiceEditorProps>;
/** A kept invoice reopened in the editor: the editor's data plus the invoice itself. */
export type InvoiceEditorData = InvoiceDraftData & { id: string; initialInvoice: InvoiceDocument; voided: boolean };

/** An invoice or credit note kept by finance, from its first draft on. */
export interface StoredInvoice {
  id: string;
  invoice: InvoiceDocument;
  /** ISO time of the last change. */
  updated: string;
  /** How the receivables each recent send touched stood before it, last send last, so sends undo in turn. */
  sends?: { id: string; was: Receivable | null }[][];
  /** The receivable it is owed under, for one sent before finance kept invoices; others are `r-` and their id. */
  receivable?: string;
  /** The last thing that happened to it, at the demo's wall time. */
  activity?: { what: InvoiceListActivity; at: string };
  /** YYYY-MM-DD its receivable was paid in full. */
  paidOn?: string;
  /** How it stood before it was paid in full, so Mark paid can be undone. */
  unpaid?: { receivable: Receivable; activity?: StoredInvoice["activity"] };
  /** When it was voided, at the demo's wall time. A void invoice is owed nothing and can't change again. */
  voided?: string;
}

/** How the invoice list was left on this device: filters, sort and columns, saved views and the one picked. Tabs live in the address. */
export interface InvoiceListView {
  state?: Partial<DataViewState>;
  views?: DataViewSavedView[];
  viewId?: string;
}

/** What the Invoices view is drawn from. */
export interface InvoiceListData {
  invoices: InvoiceListItem[];
  currency: string;
  /** The demo's now, as wall time. */
  now: string;
  trends: InvoiceListTrends;
  view: InvoiceListView;
}

/** One thing on the Overview that waits for someone, with where it opens. */
export interface AttentionItem {
  id: string;
  kind: "failed" | "dispute" | "overdue" | "draft" | "scheduled" | "price";
  title: string;
  /** Who it is about, or what changes. */
  detail: string;
  amount: number;
  /** When it is due or happens, as shown. */
  when: string;
  href: string;
}

/** The Overview's headline figures and what needs doing, most pressing first. */
export interface OverviewData {
  currency: string;
  figures: { outstanding: number; overdue: number; collected: number; mrr: number; openCount: number; lateCount: number; oldestLate: number; collectedCount: number; mrrChange: number };
  /** Recent values, oldest first, for each figure's sparkline. */
  trends: Partial<Record<"outstanding" | "overdue" | "collected" | "mrr", number[]>>;
  attention: AttentionItem[];
}

/** One line in a list of kept invoices. */
export interface InvoiceSummary {
  id: string;
  kind: InvoiceDocument["kind"];
  number: string;
  member: string;
  total: number;
  currency: string;
  status: InvoiceStatus;
  version: number;
  updated: string;
}

/** What finance needs from a backend. Swap `financeService` for a real one. */
export interface FinanceService {
  /** Payments, newest first. A payment still arriving comes as `incoming`. */
  payments(): Promise<PaymentsData>;
  payment(id: string): Promise<Payment>;
  /** Gives back all or part of a paid payment, noted in the inbox. */
  refund(id: string, refund: PaymentRefund): Promise<Payment>;
  /** Takes back a refund just made, as undo does. */
  undoRefund(id: string, refund: PaymentRefund): Promise<Payment>;
  /** Records how a retried failed charge ended; a failed retry changes nothing on the payment. Either end is noted in the inbox. */
  retry(id: string, result: PaymentRetry): Promise<Payment>;
  /** Records that a card update link went to the member of a failed payment. */
  sendCardLink(id: string): Promise<Payment>;
  /** Stores a dispute as it now stands: evidence sent or taken back, accepted, or the accept undone. Accepting, which loses it, is noted in the inbox. */
  updateDispute(id: string, dispute: PaymentDispute): Promise<Payment>;
  /** Records receipts sent for these paid payments at `at`, as the screen shows it; each payment's `receipts` gives them back. */
  sendReceipts(ids: string[], at: string): Promise<Payment[]>;
  receivables(): Promise<ReceivablesData>;
  /** Records reminders sent today; tone is the one picked for a single invoice, none for a bulk send. */
  remind(ids: string[], tone?: ReminderTone): Promise<Receivable[]>;
  /** Records a payment on an invoice, whole or part; paying what is left closes it. */
  recordPayment(id: string, amount: number): Promise<Receivable>;
  /** Splits what is still owed into a payment plan. */
  plan(id: string, installments: PlanInstallment[]): Promise<Receivable>;
  /** Marks an invoice disputed, with the reason. */
  dispute(id: string, reason: string): Promise<Receivable>;
  /** Ends a dispute and opens the invoice again. */
  resolveDispute(id: string): Promise<Receivable>;
  /** Writes off what is still owed as a loss. */
  writeOff(id: string, amount: number): Promise<Receivable>;
  /** Puts invoices back exactly as given, as undo does. */
  restore(invoices: Receivable[]): Promise<void>;
  /** Recurring revenue month by month, and the biggest payers. */
  revenue(): Promise<RevenueData>;
  /** What a new invoice starts from: members, catalog, and numbers that run on from every invoice issued. Name a member to start with them and no lines. */
  invoiceDraft(member?: string): Promise<InvoiceDraftData>;
  /** Every kept invoice and credit note, last changed first. */
  invoices(): Promise<InvoiceSummary[]>;
  /** Every kept invoice as the invoice list shows it: paid and void ones included, with headline trends and the view as last left. */
  invoiceList(): Promise<InvoiceListData>;
  /** Keeps how the invoice list was left. */
  saveInvoiceView(view: InvoiceListView): Promise<void>;
  /** Sends reminders for open invoices: one gets a friendly one, several the usual. A disputed one among several is skipped and named. */
  remindInvoices(ids: string[]): Promise<void>;
  /** Records each open invoice as paid in full today, noted in the inbox. */
  markPaid(ids: string[]): Promise<void>;
  /** Takes back a Mark paid, as undo does. */
  markUnpaid(ids: string[]): Promise<void>;
  /** Voids an open invoice: it is owed nothing from now on and stays listed as void. Noted in the inbox. */
  voidInvoice(id: string): Promise<StoredInvoice>;
  /** A sent invoice or credit note as a PDF file, with its file name. */
  invoiceFile(id: string): Promise<{ file: Blob; name: string }>;
  /** Headline figures and what waits for someone, across payments, receivables, invoices and prices. */
  overview(): Promise<OverviewData>;
  /** Every product and its price, with the list as last left. Scheduled prices whose day has come take over first. */
  priceList(): Promise<PriceListData>;
  savePriceListState(state: DataViewState): Promise<void>;
  createProduct(product: PriceListProduct): Promise<PriceListProduct>;
  /** Stores a product as it now stands; contracts and use stay as the backend counts them. */
  updateProduct(product: PriceListProduct): Promise<PriceListProduct>;
  /** Schedules a new price, changes it, or cancels it with null. Noted in the inbox now and when it takes over. */
  schedulePrice(id: string, change: PriceListChange | null): Promise<PriceListProduct>;
  /** Takes products off sale; contracts that bill them carry on. */
  archiveProducts(ids: string[]): Promise<PriceListProduct[]>;
  /** Puts archived products back on sale, or undoes an archive. */
  restoreProducts(ids: string[]): Promise<PriceListProduct[]>;
  duplicateProduct(id: string, copy: PriceListProduct): Promise<PriceListProduct>;
  /** A kept invoice with what the editor needs to open it again. */
  openInvoice(id: string): Promise<InvoiceEditorData>;
  /** Keeps a draft; without an id it starts a new one. */
  saveInvoice(invoice: InvoiceDocument, id?: string): Promise<StoredInvoice>;
  /** Sends it: an invoice starts being owed in receivables, a credit note comes off the invoice it credits. */
  sendInvoice(invoice: InvoiceDocument, id?: string): Promise<StoredInvoice>;
  /** Takes the last send back, receivables included. */
  undoSend(id: string, invoice: InvoiceDocument): Promise<StoredInvoice>;
  /** Records that the member opened a sent invoice, and tells the inbox. */
  markViewed(id: string): Promise<StoredInvoice>;
  /** Keeps it to go out at the day and time in its status; every read sends the ones whose time has come and tells the inbox. */
  scheduleInvoice(invoice: InvoiceDocument, id?: string): Promise<StoredInvoice>;
  /** Makes a scheduled invoice a draft again. */
  cancelSchedule(id: string, invoice: InvoiceDocument): Promise<StoredInvoice>;
  /** Reopens a sent invoice as a draft of its next version; what is owed stays until the correction is sent. */
  correctInvoice(id: string, invoice: InvoiceDocument): Promise<StoredInvoice>;
  /** Throws away a draft that was never sent, and gives it back for undo. */
  deleteDraft(id: string): Promise<StoredInvoice>;
  /** Puts a discarded draft back where it stood, as undo does. */
  restoreDraft(kept: StoredInvoice): Promise<StoredInvoice>;
  /** Starts a new draft with the same member and lines as an invoice, numbered next in the run. */
  duplicateInvoice(id: string): Promise<StoredInvoice>;
  /** Saves a checked VAT number to a member. */
  saveVatNumber(memberId: string, vatNumber: string): Promise<void>;
  /** Keeps a note to reuse on later invoices. */
  saveSnippet(text: string): Promise<string[]>;
}

/** Receipts now live on each payment; an older copy kept them here, by payment, until its next read. */
type PaymentsState = PaymentsData & { receipts?: Record<string, string[]> };

const paymentsStore = createMockStore<PaymentsState>("finance:payments", () => paymentsDemo);
/** Payments as stored, with receipts kept by an older copy moved onto their payments once. */
function readPayments(): PaymentsData & Pick<PaymentsState, "incoming"> {
  const { receipts, ...data } = paymentsStore.read();
  if (!receipts) return data;
  const next = { ...data, payments: data.payments.map((p) => (receipts[p.id]?.length ? { ...p, receipts: [...(p.receipts ?? []), ...receipts[p.id]] } : p)) };
  paymentsStore.write(next);
  return next;
}
/** Payment plans, by invoice, beside what the screen shows. */
type ReceivablesState = ReceivablesData & { plans?: Record<string, PlanInstallment[]> };

const receivablesStore = createMockStore<ReceivablesState>("finance:receivables", () => receivablesDemo);
const revenueStore = createMockStore<RevenueData>("finance:revenue", () => financeDashboard);
const invoiceStore = createMockStore<InvoiceDraftData>("finance:invoice-draft", () => ({ ...invoiceEditor, members: [...invoiceEditor.members, ...MORE_MEMBERS] }));
/** A directory company finance has never billed, as far as the directory knows it. */
const fromDirectory = (m: (typeof memberDirectory.members)[number]): InvoiceMember => ({
  address: [m.location],
  business: true,
  contact: m.owner,
  country: invoiceEditor.seller.country,
  email: "",
  id: `m-dir-${m.id}`,
  location: m.location,
  name: m.name,
  plan: m.plan,
});
const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
/**
 * Everyone finance invoices: the editor's members, those the seeded
 * invoices need even when the editor's data was kept before them, and
 * every other company in the member directory, so any member can be billed.
 */
function billedMembers() {
  const stored = invoiceStore.read().members;
  const known = [...stored, ...MORE_MEMBERS.filter((m) => !stored.some((x) => x.id === m.id))];
  return [...known, ...memberDirectory.members.filter((d) => !known.some((m) => sameName(m.name, d.name))).map(fromDirectory)];
}
/** Starts with the invoices behind every open receivable, a draft and a scheduled one, numbered on from the editor's run. */
const keptStore = createMockStore<StoredInvoice[]>("finance:invoices", () =>
  seedInvoices({
    home: invoiceEditor.seller.country,
    members: billedMembers(),
    receivables: receivablesStore.read().invoices,
    receivablesToday: receivablesStore.read().today,
    sequence: { ...invoiceEditor.sequence, next: nextInRun(invoiceEditor.sequence, [...invoiceEditor.used, ...receivablesDemo.invoices.map((r) => r.number)]) },
    today: invoiceEditor.today,
  }),
);
const cents = (n: number) => Math.round(n * 100) / 100;
const refundedOf = (p: Payment) => (p.refunds ?? []).reduce((n, r) => n + r.amount, 0);
const euros = (currency: string, n: number) => new Intl.NumberFormat("en-IE", { currency, maximumFractionDigits: 2, minimumFractionDigits: Number.isInteger(n) ? 0 : 2, style: "currency" }).format(n);
/** "Fjord Robotics'" and "Synergy Tech's". */
const possessive = (name: string) => (/s$/i.test(name) ? `${name}'` : `${name}'s`);
const shortDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { day: "numeric", month: "short", timeZone: "UTC" });

/** The next number in a run, past every number already used with that prefix. */
function nextInRun(run: { prefix: string; next: number }, used: string[]) {
  const taken = used.filter((n) => n.startsWith(run.prefix)).map((n) => Number(n.slice(run.prefix.length)));
  return Math.max(run.next, ...taken.filter(Number.isFinite).map((n) => n + 1));
}

/** Where an invoice opens in the app. */
const invoiceHref = (id: string) => `/finance/invoices/${encodeURIComponent(id)}`;
/** The workspace a member belongs to, by the location finance or the directory knows for it. */
function workspaceOf(member: string) {
  const location = billedMembers().find((m) => m.name === member)?.location ?? memberDirectory.members.find((m) => m.name === member)?.location;
  return workspaceAt(location);
}

function findPayment(id: string) {
  const payment = readPayments().payments.find((p) => p.id === id);
  if (!payment) throw new Error(`No payment ${id}.`);
  return payment;
}

function changePayment(id: string, change: (p: Payment) => Payment) {
  const next = change(findPayment(id));
  paymentsStore.update((data) => ({ ...data, payments: data.payments.map((p) => (p.id === id ? next : p)) }));
  return next;
}

const sameRefund = (a: PaymentRefund, b: PaymentRefund) => a.amount === b.amount && a.at === b.at && a.reason === b.reason;

const owedOn = (r: Receivable) => r.amount - (r.paid ?? 0);
const isClosed = (r: Receivable) => r.status === "paid" || r.status === "written-off";
/** Amounts as the receivables screen writes them: sign first, whole units. */
const whole = (currency: string, n: number) => `${currency}${Math.round(n).toLocaleString("en-US")}`;
const TONE_TEXT: Record<ReminderTone, string> = { final: "Final notice sent", firm: "Firm reminder sent", friendly: "Friendly reminder sent" };

function findReceivable(id: string) {
  const invoice = receivablesStore.read().invoices.find((r) => r.id === id);
  if (!invoice) throw new Error(`No invoice ${id}.`);
  return invoice;
}

/** Changes one open invoice and adds what happened to its history, dated today. */
function changeReceivable(id: string, change: (r: Receivable, data: ReceivablesState) => Receivable, event?: (r: Receivable, data: ReceivablesState) => string) {
  const current = findReceivable(id);
  const data = receivablesStore.read();
  if (isClosed(current)) throw new Error(`${current.number} is closed.`);
  const changed = change(current, data);
  const text = event?.(current, data);
  const next: Receivable = text ? { ...changed, history: [...(current.history ?? []), { text, when: shortDate(data.today) }] } : changed;
  receivablesStore.update((all) => ({ ...all, invoices: all.invoices.map((r) => (r.id === id ? next : r)) }));
  return next;
}

/* ----- invoices ----- */

/** Sends an invoice remembers for undo. */
const SENDS_KEPT = 5;
/** An EU VAT number starts with the country's code (Greece uses EL), then 8 to 12 letters or digits. */
const vatFits = (country: string, vat: string) => vat.startsWith(country === "GR" ? "EL" : country) && /^[A-Z]{2}[0-9A-Z]{8,12}$/.test(vat);
const dayGap = (from: string, to: string) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);
const stamp = () => new Date().toISOString();
const newId = () => `inv_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const receivableIdOf = (kept: StoredInvoice) => kept.receivable ?? `r-${kept.id}`;
const isSent = (kept: StoredInvoice) => kept.invoice.status.kind === "sent";

function findKept(id: string) {
  const kept = keptStore.read().find((k) => k.id === id);
  if (!kept) throw new Error("That invoice is no longer here.");
  return kept;
}

/** Writes one kept invoice back, newest change first. */
function keep(next: StoredInvoice) {
  keptStore.update((all) => [next, ...all.filter((k) => k.id !== next.id)]);
  return next;
}

/** Every number taken by an issued, open or kept invoice, but the one being edited. */
function usedNumbers(except?: string) {
  const own = except ? findKept(except).invoice.number : undefined;
  const kept = keptStore.read().filter((k) => k.id !== except).map((k) => k.invoice.number);
  const used = [...invoiceStore.read().used, ...receivablesStore.read().invoices.map((r) => r.number), ...kept];
  return [...new Set(used.filter((n) => n && n !== own))];
}

/** Members as the editor sees them: usage already billed drops off, and sent invoices can be credited. */
function membersNow(): InvoiceMember[] {
  const sent = keptStore.read().filter((k) => isSent(k) && !k.voided && k.invoice.kind === "invoice");
  const billed = new Set(sent.flatMap((k) => k.invoice.lines.map((l) => l.usageId).filter(Boolean)));
  // A number finance keeps an invoice for is told by that invoice, not by the demo's own past list.
  const keptNumbers = new Set(keptStore.read().map((k) => k.invoice.number));
  return billedMembers().map((m) => {
    const theirs = sent.filter((k) => k.invoice.memberId === m.id);
    return {
      ...m,
      invoices: [
        ...theirs.map((k) => ({
          issued: k.invoice.issued,
          lines: k.invoice.lines.filter((l) => l.quantity > 0).map((l, i) => ({ description: l.description, id: `${k.id}-${i}`, price: l.price, quantity: l.quantity, unit: l.unit, vat: l.vat })),
          number: k.invoice.number,
        })),
        ...(m.invoices ?? []).filter((past) => !keptNumbers.has(past.number)),
      ],
      unbilled: m.unbilled?.filter((u) => !billed.has(u.id)),
    };
  });
}

function editorData(except?: string): InvoiceDraftData {
  const draft = invoiceStore.read();
  const used = usedNumbers(except);
  return {
    ...draft,
    catalog: products.catalog(),
    today: localDay(demoNow()),
    creditSequence: { ...draft.creditSequence, next: nextInRun(draft.creditSequence, used) },
    members: membersNow(),
    sequence: { ...draft.sequence, next: nextInRun(draft.sequence, used) },
    used,
  };
}

/** What a backend checks before an invoice goes out, in words. */
function problemToSend(invoice: InvoiceDocument, id?: string): string | null {
  const member = billedMembers().find((m) => m.id === invoice.memberId);
  if (!member) return "Pick who it is for";
  if (!invoice.number) return "It needs a number";
  if (usedNumbers(id).includes(invoice.number)) return `${invoice.number} is already used`;
  if (!invoice.lines.length) return invoice.kind === "credit" ? "Pick lines to credit" : "Add a line first";
  if (invoice.kind === "invoice" && invoice.totals.total <= 0) return "The total has to be above zero";
  if (invoice.kind === "credit" && invoice.totals.total >= 0) return "A credit note takes money off";
  if (invoice.regime === "reverse" && !invoice.vatNumber) return `Add ${member.name}'s VAT number first`;
  if (invoice.instalments?.some((x) => x.amount <= 0)) return "Every instalment has to be above zero";
  return null;
}

/** Starts or updates a kept invoice as given, after checking the change is allowed. */
/** What a change to an invoice's document did, as the invoice list tells it. */
const didTo = (invoice: InvoiceDocument, current?: StoredInvoice): InvoiceListActivity =>
  invoice.status.kind === "scheduled" ? "scheduled" : invoice.status.kind === "sent" ? (current && isSent(current) ? "edited" : "sent") : current ? "edited" : "created";
const did = (what: InvoiceListActivity) => ({ at: demoWallNow(), what });

/** Starts or updates a kept invoice as given, after checking the change is allowed. A void invoice takes no change. */
function put(invoice: InvoiceDocument, id: string | undefined, allowed: (current: StoredInvoice | undefined) => string | null) {
  const current = id ? findKept(id) : undefined;
  if (current?.voided) throw new Error(`${current.invoice.number} is void.`);
  const problem = allowed(current);
  if (problem) throw new Error(problem);
  return keep({ ...current, activity: did(didTo(invoice, current)), id: current?.id ?? newId(), invoice, updated: stamp() });
}

/** The receivables a send changes, with what each was before, and the change itself. */
function receivablesForSend(kept: StoredInvoice, invoice: InvoiceDocument, again: boolean) {
  const data = receivablesStore.read();
  const when = shortDate(data.today);
  const member = billedMembers().find((m) => m.id === invoice.memberId);
  const late = dayGap(invoice.due, data.today);
  const total = cents(invoice.totals.total);
  if (invoice.kind === "invoice") {
    const id = receivableIdOf(kept);
    const was = data.invoices.find((r) => r.id === id) ?? null;
    const text = again ? "Sent again" : invoice.version > 1 ? `Version ${invoice.version} sent` : "Sent";
    const next: Receivable = was
      ? { ...was, amount: again ? was.amount : total, history: [...(was.history ?? []), { text, when }], late: again ? was.late : late }
      : { amount: total, contact: member?.email ?? "", customer: member?.name ?? "", history: [{ text, when }], id, late, location: member?.location ?? "", number: invoice.number };
    return [{ next, was }];
  }
  // A credit note comes off the invoice it credits while that one is still owed.
  const credited = data.invoices.find((r) => r.number === invoice.credit?.of && !isClosed(r));
  if (!credited || again) return [];
  const off = Math.min(-total, owedOn(credited));
  const amount = cents(credited.amount - off);
  const next: Receivable = {
    ...credited,
    amount,
    history: [...(credited.history ?? []), { text: `Credit ${invoice.number}: −${whole(data.currency, off)}`, when }],
    status: amount - (credited.paid ?? 0) <= 0 ? "paid" : credited.status,
  };
  return [{ next, was: credited }];
}

function applyReceivables(changes: { id: string; next: Receivable | null }[]) {
  receivablesStore.update((data) => {
    let invoices = data.invoices;
    for (const { id, next } of changes) {
      const there = invoices.some((r) => r.id === id);
      if (!next) invoices = invoices.filter((r) => r.id !== id);
      else invoices = there ? invoices.map((r) => (r.id === id ? next : r)) : [next, ...invoices];
    }
    return { ...data, invoices };
  });
}

/** Sends a kept invoice: what is owed moves in receivables, and the send is remembered for undo. */
function deliver(kept: StoredInvoice, invoice: InvoiceDocument, again: boolean) {
  const changes = receivablesForSend(kept, invoice, again);
  applyReceivables(changes.map(({ next }) => ({ id: next.id, next })));
  const sends = [...(kept.sends ?? []), changes.map(({ next, was }) => ({ id: next.id, was }))].slice(-SENDS_KEPT);
  return keep({ ...kept, sends });
}

/** When a scheduled invoice goes out, in the demo's time. */
const dueAt = (status: InvoiceStatus) => (status.kind === "scheduled" ? Date.parse(`${status.day}T${status.time}:00`) : Number.NaN);

/**
 * What a backend's job would do on its own: sends every scheduled invoice
 * whose time has come. One that can no longer go out, say its number was
 * taken since, goes back to a draft rather than failing every read.
 */
async function sendDue() {
  const now = demoNow();
  const due = keptStore.read().filter((k) => dueAt(k.invoice.status) <= now);
  // Every due invoice moves before the first post, so a read that runs meanwhile can't send one twice.
  const posts: InboxPost[] = [];
  for (const kept of due) {
    const member = billedMembers().find((m) => m.id === kept.invoice.memberId);
    // Told at the time it was due, in real time, even when the read comes long after.
    const at = new Date(Math.min(Date.now(), realAt(dueAt(kept.invoice.status)))).toISOString();
    const told = { at, href: invoiceHref(kept.id), key: `finance:sent:${kept.id}`, module: "finance", workspace: workspaceAt(member?.location) };
    const problem = problemToSend(kept.invoice, kept.id);
    if (problem) {
      keep({ ...kept, invoice: { ...kept.invoice, status: { kind: "draft" } }, updated: stamp() });
      posts.push({ ...told, icon: "failed", text: `${kept.invoice.number || "A scheduled invoice"} couldn't go out and is a draft again` });
      continue;
    }
    const sent = keep({ ...kept, activity: { at: wallTime(dueAt(kept.invoice.status)), what: "sent" }, invoice: { ...kept.invoice, status: { kind: "sent", viewed: false } }, updated: stamp() });
    deliver(sent, sent.invoice, false);
    posts.push({ ...told, icon: "sent", text: `${sent.invoice.number} went out to ${member?.name ?? "the member"}` });
  }
  await Promise.all(posts.map((post) => inboxService.post(post)));
}

/* ----- the invoice list ----- */

const listViewStore = createMockStore<InvoiceListView>("finance:invoice-view", () => ({}));
const REMINDER_TEXTS = new Set<string>([...Object.values(TONE_TEXT), "Reminder sent"]);
const receivableHref = (id: string) => `/finance?view=receivables&invoice=${encodeURIComponent(id)}`;
const keptFor = (rid: string) => keptStore.read().find((k) => receivableIdOf(k) === rid);
const receivableOf = (kept: StoredInvoice) => receivablesStore.read().invoices.find((r) => r.id === receivableIdOf(kept));
const remindersOn = (r: Receivable) => {
  const sent = (r.history ?? []).filter((e) => REMINDER_TEXTS.has(e.text)).length;
  // A reminder the demo sent before history was kept counts once.
  return sent || (r.reminded ? 1 : 0);
};

/** Where an invoice stands in the list: a closed receivable decides paid or void, a void one stays void. One paid before receivables were kept has none. */
function listStatusOf(kept: StoredInvoice, r: Receivable | undefined): InvoiceListStatus {
  const { status, kind } = kept.invoice;
  if (kept.voided || r?.status === "written-off") return "void";
  if (status.kind !== "sent") return status.kind;
  if (kind === "invoice" && (r ? r.status === "paid" : Boolean(kept.paidOn))) return "paid";
  return status.viewed ? "viewed" : "sent";
}

const FALLBACK_ACTIVITY: Record<InvoiceListStatus, InvoiceListActivity> = { draft: "edited", overdue: "sent", paid: "paid", scheduled: "scheduled", sent: "sent", viewed: "viewed", void: "voided" };

function listItemOf(kept: StoredInvoice, r: Receivable | undefined, members: InvoiceMember[], today: string): InvoiceListItem {
  const { invoice } = kept;
  const status = listStatusOf(kept, r);
  const out = status !== "draft" && status !== "scheduled";
  const reminders = r ? remindersOn(r) : 0;
  return {
    activity: kept.activity ?? { at: wallTime(Date.parse(kept.updated)), what: FALLBACK_ACTIVITY[status] },
    amount: invoice.totals.total,
    due: invoice.kind === "invoice" && invoice.status.kind !== "draft" ? invoice.due : null,
    id: kept.id,
    issued: out ? invoice.issued : null,
    kind: invoice.kind,
    member: members.find((m) => m.id === invoice.memberId)?.name ?? "",
    number: invoice.number,
    status,
    ...(invoice.status.kind === "scheduled" && { sendAt: `${invoice.status.day}T${invoice.status.time}:00Z` }),
    ...(status === "paid" && { paidOn: kept.paidOn ?? today }),
    ...(reminders > 0 && { reminders }),
  };
}

/** A demo trend's shape, scaled so it ends on today's figure: the mock keeps no history of its own. */
const endingOn = (shape: number[] | undefined, now: number, counts = false) => {
  const last = shape?.at(-1);
  if (!shape || !last) return undefined;
  return shape.map((v, i) => (i === shape.length - 1 ? now : counts ? Math.round((v * now) / last) : cents((v * now) / last)));
};
const sumOf = (list: InvoiceListItem[]) => cents(list.reduce((n, i) => n + i.amount, 0));

/** Sends reminders for open receivables and notes them on their invoices. */
function sendReminders(rows: Receivable[], tone?: ReminderTone) {
  const when = shortDate(receivablesStore.read().today);
  const sent = rows.map((r) => changeReceivable(r.id, (x) => ({ ...x, reminded: when }), () => (tone ? TONE_TEXT[tone] : "Reminder sent")));
  for (const r of sent) {
    const kept = keptFor(r.id);
    if (kept) keep({ ...kept, activity: did("reminded") });
  }
  return sent;
}

/** Notes on its invoice that a receivable was just paid in full, and tells the inbox. */
async function notePaid(before: Receivable) {
  const kept = keptFor(before.id);
  if (kept) keep({ ...kept, activity: did("paid"), paidOn: localDay(demoNow()), unpaid: { activity: kept.activity, receivable: before } });
  await inboxService.post({
    href: kept ? invoiceHref(kept.id) : receivableHref(before.id),
    key: `finance:paid:${before.id}`,
    module: "finance",
    read: true,
    text: `You marked ${before.number} paid`,
    workspace: workspaceOf(before.customer),
  });
}

/** Takes back what `notePaid` noted, when a payment in full is undone. */
async function noteUnpaid(rid: string) {
  const kept = keptFor(rid);
  if (kept) {
    const { paidOn: _, unpaid, ...rest } = kept;
    keep({ ...rest, activity: unpaid?.activity ?? did("edited") });
  }
  await inboxService.withdraw(`finance:paid:${rid}`);
}

/* ----- PDFs ----- */

const pdfMoney = (currency: string, n: number) => euros(currency, n).replace("−", "-");
const pdfDay = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC", year: "numeric" });
/** Lines a page holds before the totals; the rest are summed into one. */
const PDF_LINES = 26;

/** A kept invoice or credit note on one A4 page: who from and to, its lines and totals. */
function invoicePdf(kept: StoredInvoice) {
  const { invoice } = kept;
  const { seller } = invoiceStore.read();
  const member = billedMembers().find((m) => m.id === invoice.memberId);
  const money = (n: number) => pdfMoney(invoice.currency, n);
  const shown = invoice.lines.length > PDF_LINES ? invoice.lines.slice(0, PDF_LINES - 1) : invoice.lines;
  const rest = invoice.lines.slice(shown.length);
  const lineTotal = (l: InvoiceDocument["lines"][number]) => cents(l.quantity * l.price * (1 - (l.discount ?? 0) / 100));
  const rows = [
    ...shown.map((l) => ({ amount: lineTotal(l), text: l.description, qty: `${l.quantity} × ${money(l.price)}` })),
    ...(rest.length ? [{ amount: cents(rest.reduce((n, l) => n + lineTotal(l), 0)), qty: "", text: `${rest.length} more lines` }] : []),
  ];
  const top = 300;
  const foot = top + rows.length * 18 + 24;
  return pdfOf(
    [
      { bold: true, size: 18, text: invoice.kind === "credit" ? "Credit note" : "Invoice", y: 72 },
      { right: true, size: 10, text: invoice.number, x: 539, y: 70 },
      { bold: true, text: seller.name, y: 108 },
      ...seller.address.map((line, i) => ({ size: 9, text: line, y: 122 + i * 12 })),
      { size: 9, text: `VAT ${seller.vatNumber}`, y: 122 + seller.address.length * 12 },
      { size: 9, text: "Billed to", x: 320, y: 108 },
      { bold: true, text: member?.name ?? "", x: 320, y: 122 },
      ...(member?.address ?? []).map((line, i) => ({ size: 9, text: line, x: 320, y: 136 + i * 12 })),
      ...(invoice.vatNumber ? [{ size: 9, text: `VAT ${invoice.vatNumber}`, x: 320, y: 136 + (member?.address.length ?? 0) * 12 }] : []),
      { size: 9, text: "Issued", y: 230 },
      { text: pdfDay(invoice.issued), y: 244 },
      ...(invoice.kind === "invoice" ? [{ size: 9, text: "Due", x: 180, y: 230 }, { text: pdfDay(invoice.due), x: 180, y: 244 }] : []),
      ...(invoice.credit ? [{ size: 9, text: "Credits", x: 180, y: 230 }, { text: invoice.credit.of, x: 180, y: 244 }] : []),
      { bold: true, size: 9, text: "Description", y: top - 16 },
      { bold: true, right: true, size: 9, text: "Amount", x: 539, y: top - 16 },
      ...rows.flatMap((r, i) => [
        { size: 9, text: r.text.length > 62 ? `${r.text.slice(0, 61)}…` : r.text, y: top + i * 18 },
        { right: true, size: 9, text: r.qty, x: 440, y: top + i * 18 },
        { right: true, size: 9, text: money(r.amount), x: 539, y: top + i * 18 },
      ]),
      { size: 9, text: "Subtotal", x: 380, y: foot },
      { right: true, size: 9, text: money(invoice.totals.subtotal - invoice.totals.discounts), x: 539, y: foot },
      { size: 9, text: "VAT", x: 380, y: foot + 14 },
      { right: true, size: 9, text: money(invoice.totals.vat), x: 539, y: foot + 14 },
      { bold: true, text: "Total", x: 380, y: foot + 34 },
      { bold: true, right: true, text: money(invoice.totals.total), x: 539, y: foot + 34 },
      ...(invoice.note ? [{ size: 9, text: invoice.note.length > 90 ? `${invoice.note.slice(0, 89)}…` : invoice.note, y: foot + 64 }] : []),
      { size: 8, text: `${seller.email} · IBAN ${seller.iban}`, y: 800 },
    ],
    `${invoice.number} · ${member?.name ?? seller.name}`,
  );
}

/* ----- overview ----- */

const NEEDS_ORDER: AttentionItem["kind"][] = ["failed", "dispute", "overdue", "scheduled", "draft", "price"];
const endOf = (m: RevenueData["months"][number]) => m.start + m.moves.new.reduce((n, x) => n + x.amount, 0) + m.moves.expansion.reduce((n, x) => n + x.amount, 0) - m.moves.contraction.reduce((n, x) => n + x.amount, 0) - m.moves.churn.reduce((n, x) => n + x.amount, 0);

function attention(): AttentionItem[] {
  const pays = readPayments().payments;
  const rec = receivablesStore.read();
  const members = billedMembers();
  const nameOf = (k: StoredInvoice) => members.find((m) => m.id === k.invoice.memberId)?.name ?? "";
  const kept = keptStore.read().filter((k) => !k.voided);
  const items: AttentionItem[] = [
    ...pays
      .filter((p) => p.status === "failed")
      .map((p) => ({ amount: p.amount, detail: p.description, href: `/finance?view=payments&payment=${encodeURIComponent(p.id)}`, id: `failed:${p.id}`, kind: "failed" as const, title: p.member, when: p.at })),
    ...pays
      .filter((p) => p.status === "disputed" && p.dispute && !p.dispute.lost && !p.dispute.sent)
      .map((p) => ({ amount: p.amount, detail: p.description, href: `/finance?view=payments&payment=${encodeURIComponent(p.id)}`, id: `dispute:${p.id}`, kind: "dispute" as const, title: p.member, when: p.dispute?.due ?? "" })),
    ...rec.invoices
      .filter((r) => !isClosed(r) && r.late > 0 && r.status !== "disputed")
      .toSorted((a, b) => b.late - a.late)
      .map((r) => ({ amount: owedOn(r), detail: r.customer, href: receivableHref(r.id), id: `overdue:${r.id}`, kind: "overdue" as const, title: r.number, when: `${r.late}d late` })),
    ...kept
      .filter((k) => k.invoice.status.kind === "scheduled")
      .map((k) => {
        const s = k.invoice.status as Extract<InvoiceStatus, { kind: "scheduled" }>;
        return { amount: k.invoice.totals.total, detail: nameOf(k), href: invoiceHref(k.id), id: `scheduled:${k.id}`, kind: "scheduled" as const, title: k.invoice.number, when: `${shortDate(s.day)}, ${s.time}` };
      }),
    ...kept
      .filter((k) => k.invoice.status.kind === "draft")
      .map((k) => ({ amount: k.invoice.totals.total, detail: nameOf(k), href: invoiceHref(k.id), id: `draft:${k.id}`, kind: "draft" as const, title: k.invoice.number || "Draft", when: shortDate(localDay(Date.parse(k.updated))) })),
    ...products.upcoming().map((p) => ({
      amount: p.scheduled?.price ?? p.price,
      detail: `${euros(invoiceStore.read().currency, p.price)} → ${euros(invoiceStore.read().currency, p.scheduled?.price ?? p.price)}`,
      href: products.href(p.id),
      id: `price:${p.id}`,
      kind: "price" as const,
      title: p.name,
      when: shortDate(p.scheduled?.effective ?? ""),
    })),
  ];
  return items.toSorted((a, b) => NEEDS_ORDER.indexOf(a.kind) - NEEDS_ORDER.indexOf(b.kind));
}


export const financeService: FinanceService = {
  archiveProducts: async (ids) => {
    await latency();
    return products.archive(ids, true);
  },
  cancelSchedule: async (id, invoice) => {
    await latency();
    return put({ ...invoice, status: { kind: "draft" } }, id, (current) => (current?.invoice.status.kind === "scheduled" ? null : "That invoice is not scheduled"));
  },
  correctInvoice: async (id, invoice) => {
    await latency();
    return put({ ...invoice, status: { kind: "draft" } }, id, (current) => (current && isSent(current) ? null : "Only a sent invoice can be corrected"));
  },
  createProduct: async (product) => {
    await latency();
    return products.create(product);
  },
  deleteDraft: async (id) => {
    await latency();
    const kept = findKept(id);
    if (kept.invoice.status.kind !== "draft") throw new Error("Only a draft can be discarded.");
    keptStore.update((all) => all.filter((k) => k.id !== id));
    return kept;
  },
  duplicateInvoice: async (id) => {
    await latency();
    const { invoice } = findKept(id);
    if (invoice.kind !== "invoice") throw new Error("Only an invoice can be duplicated.");
    const { sequence, today } = editorData();
    const { credit: _, instalments: __, ...rest } = invoice;
    // Usage on the original stays billed there; the copy bills the same lines again, not the same usage.
    const lines = invoice.lines.map(({ usageId: ___, ...line }) => line);
    return keep({ activity: did("created"), id: newId(), invoice: { ...rest, issued: today, lines, number: `${sequence.prefix}${sequence.next}`, status: { kind: "draft" }, version: 1 }, updated: stamp() });
  },
  duplicateProduct: async (id, copy) => {
    await latency();
    return products.duplicate(id, copy);
  },
  dispute: async (id, reason) => {
    await latency();
    if (!reason.trim()) throw new Error("Pick why it is disputed.");
    return changeReceivable(id, (r) => ({ ...r, note: reason.trim(), status: "disputed" }), () => `Disputed: ${reason.trim().toLowerCase()}`);
  },
  invoiceDraft: async (member) => {
    await latency();
    await sendDue();
    const data = editorData();
    const picked = member ? data.members.find((m) => sameName(m.name, member)) : undefined;
    // Someone named starts with nobody else's lines.
    return picked ? { ...data, lines: [], memberId: picked.id } : data;
  },
  invoiceFile: async (id) => {
    await latency();
    const kept = findKept(id);
    if (kept.invoice.status.kind === "draft") throw new Error("A draft has no PDF yet.");
    return { file: invoicePdf(kept), name: `${kept.invoice.number || "invoice"}.pdf` };
  },
  invoiceList: async () => {
    await latency();
    await sendDue();
    const members = billedMembers();
    const { invoices: owed } = receivablesStore.read();
    const now = demoWallNow();
    const today = now.slice(0, 10);
    const invoices = keptStore.read().map((k) => listItemOf(k, owed.find((r) => r.id === receivableIdOf(k)), members, today));
    const open = invoices.filter((i) => i.kind === "invoice" && (i.status === "sent" || i.status === "viewed"));
    const trends: InvoiceListTrends = {
      drafts: endingOn(invoiceListTrends?.drafts, invoices.filter((i) => i.status === "draft").length, true),
      outstanding: endingOn(invoiceListTrends?.outstanding, sumOf(open)),
      overdue: endingOn(invoiceListTrends?.overdue, sumOf(open.filter((i) => i.due !== null && i.due < today))),
      paid: endingOn(invoiceListTrends?.paid, sumOf(invoices.filter((i) => i.status === "paid" && i.paidOn?.startsWith(today.slice(0, 7))))),
    };
    return { currency: invoiceStore.read().currency, invoices, now, trends, view: listViewStore.read() };
  },
  invoices: async () => {
    await latency();
    await sendDue();
    const members = billedMembers();
    return keptStore.read().map(({ id, invoice, updated }) => ({
      currency: invoice.currency,
      id,
      kind: invoice.kind,
      member: members.find((m) => m.id === invoice.memberId)?.name ?? "",
      number: invoice.number,
      status: invoice.status,
      total: invoice.totals.total,
      updated,
      version: invoice.version,
    }));
  },
  markPaid: async (ids) => {
    await latency();
    const rows = ids.map((id) => {
      const kept = findKept(id);
      const r = receivableOf(kept);
      if (kept.voided || kept.invoice.kind !== "invoice" || !isSent(kept) || !r || isClosed(r)) throw new Error(`${kept.invoice.number || "That invoice"} is not open.`);
      return r;
    });
    for (const r of rows) changeReceivable(r.id, (x) => ({ ...x, paid: x.amount, status: "paid" }), (x, data) => `Paid ${whole(data.currency, owedOn(x))}`);
    await Promise.all(rows.map(notePaid));
  },
  markUnpaid: async (ids) => {
    await latency();
    const rows = ids.map((id) => {
      const kept = findKept(id);
      const r = receivableOf(kept);
      if (!kept.unpaid || r?.status !== "paid") throw new Error(`${kept.invoice.number} changed since; open it in Receivables.`);
      return kept.unpaid.receivable;
    });
    applyReceivables(rows.map((was) => ({ id: was.id, next: was })));
    await Promise.all(rows.map((was) => noteUnpaid(was.id)));
  },
  markViewed: async (id) => {
    await latency();
    const kept = findKept(id);
    if (!isSent(kept)) throw new Error(`${kept.invoice.number} has not gone out.`);
    if (kept.invoice.status.kind === "sent" && kept.invoice.status.viewed) return kept;
    const rid = receivableIdOf(kept);
    const { today } = receivablesStore.read();
    // The member's open shows in what receivables tell about the invoice.
    receivablesStore.update((data) => ({
      ...data,
      invoices: data.invoices.map((r) => (r.id === rid ? { ...r, history: [...(r.history ?? []), { text: "Opened", when: shortDate(today) }] } : r)),
    }));
    const opened = keep({ ...kept, activity: did("viewed"), invoice: { ...kept.invoice, status: { kind: "sent", viewed: true } }, updated: stamp() });
    const member = billedMembers().find((m) => m.id === kept.invoice.memberId);
    await inboxService.post({ href: invoiceHref(id), icon: "opened", key: `finance:opened:${id}`, module: "finance", text: `opened ${kept.invoice.number}`, who: member?.contact || member?.name, workspace: workspaceAt(member?.location) });
    return opened;
  },
  openInvoice: async (id) => {
    await latency();
    await sendDue();
    const kept = findKept(id);
    return { ...editorData(id), id, initialInvoice: kept.invoice, lines: kept.invoice.lines, memberId: kept.invoice.memberId, voided: Boolean(kept.voided) };
  },
  overview: async () => {
    await latency();
    await sendDue();
    const rec = receivablesStore.read();
    const open = rec.invoices.filter((r) => !isClosed(r));
    const late = open.filter((r) => r.late > 0 && r.status !== "disputed");
    const paid = readPayments().payments.filter((p) => p.status === "succeeded");
    const { months } = revenueStore.read();
    const mrrs = months.map(endOf);
    const [mrr = 0, before = 0] = [mrrs.at(-1), mrrs.at(-2)];
    const outstanding = cents(open.reduce((n, r) => n + owedOn(r), 0));
    const overdue = cents(late.reduce((n, r) => n + owedOn(r), 0));
    const collected = cents(paid.reduce((n, p) => n + p.amount - refundedOf(p), 0));
    return {
      attention: attention(),
      currency: invoiceStore.read().currency,
      figures: {
        collected,
        collectedCount: paid.length,
        lateCount: late.length,
        mrr,
        mrrChange: before ? (mrr - before) / before : 0,
        oldestLate: late.reduce((n, r) => Math.max(n, r.late), 0),
        openCount: open.length,
        outstanding,
        overdue,
      },
      trends: {
        collected: endingOn(invoiceListTrends?.paid, collected),
        mrr: mrrs.length > 1 ? mrrs : undefined,
        outstanding: endingOn(invoiceListTrends?.outstanding, outstanding),
        overdue: endingOn(invoiceListTrends?.overdue, overdue),
      },
    };
  },
  payment: async (id) => {
    await latency();
    return findPayment(id);
  },
  payments: async () => {
    await latency();
    const data = readPayments();
    const { incoming, ...shown } = data;
    if (!incoming) return shown;
    // The live payment arrives once, on screen. It is stored settled at once, so
    // what happens to it next saves, and from the next visit on it is a plain row.
    const settled: Payment = { ...incoming, at: `Today, ${incoming.at}`, fee: cents(incoming.amount * 0.015), payout: "Dec 30", status: "succeeded" };
    const { incoming: __, ...rest } = data;
    paymentsStore.write({ ...rest, payments: [settled, ...rest.payments] });
    return { ...shown, incoming };
  },
  plan: async (id, installments) => {
    await latency();
    const current = findReceivable(id);
    if (current.status === "disputed") throw new Error(`Resolve the dispute on ${current.number} first.`);
    if (installments.length < 2) throw new Error("A plan needs at least two payments.");
    if (installments.some((x) => !(x.amount > 0))) throw new Error("Every payment in a plan has to be above zero.");
    if (Math.round(installments.reduce((n, x) => n + x.amount, 0)) !== Math.round(owedOn(current))) throw new Error(`The plan has to add up to what is owed on ${current.number}.`);
    const next = changeReceivable(id, (r) => ({ ...r, status: "plan" }), () => `Plan: ${installments.length} monthly payments from ${installments[0]?.due}`);
    receivablesStore.update((data) => ({ ...data, plans: { ...data.plans, [id]: installments } }));
    return next;
  },
  priceList: async () => {
    await latency();
    return products.read();
  },
  receivables: async () => {
    await latency();
    await sendDue();
    const { plans: _, ...shown } = receivablesStore.read();
    return shown;
  },
  recordPayment: async (id, amount) => {
    await latency();
    const current = findReceivable(id);
    const left = owedOn(current);
    if (!Number.isFinite(amount) || amount <= 0) throw new Error("Enter an amount above zero.");
    if (amount > left) throw new Error(`Only ${whole(receivablesStore.read().currency, left)} is left on ${current.number}.`);
    const next = changeReceivable(
      id,
      (r) => ({ ...r, paid: (r.paid ?? 0) + amount, status: amount >= left ? "paid" : r.status }),
      (_, data) => `Paid ${whole(data.currency, amount)}`,
    );
    if (next.status === "paid") await notePaid(current);
    return next;
  },
  refund: async (id, refund) => {
    await latency();
    const { currency } = paymentsStore.read();
    const { amount, reason } = refund;
    const next = changePayment(id, (payment) => {
      if (payment.status !== "succeeded") throw new Error("Only paid payments can be refunded.");
      if (!Number.isFinite(amount) || amount <= 0) throw new Error("Enter an amount above zero.");
      const left = cents(payment.amount - refundedOf(payment));
      if (left <= 0) throw new Error("This payment is already fully refunded.");
      if (cents(amount) > left) throw new Error(`That is more than the ${euros(currency, left)} left to refund.`);
      if (!reason.trim()) throw new Error("Give a reason for the refund.");
      return { ...payment, refunds: [...(payment.refunds ?? []), { ...refund, amount: cents(amount), reason: reason.trim() }] };
    });
    // Keyed by its place among the payment's refunds, so undoing that one takes it back.
    await inboxService.post({ href: `/finance?view=payments&payment=${id}`, icon: "refund", key: `finance:refund:${id}:${next.refunds?.length ?? 1}`, module: "finance", read: true, text: `You refunded ${euros(currency, cents(amount))} to ${next.member}`, workspace: workspaceOf(next.member) });
    return next;
  },
  remind: async (ids, tone) => {
    await latency();
    const rows = ids.map(findReceivable);
    const blocked = rows.find((r) => isClosed(r) || (!tone && r.status === "disputed"));
    if (blocked) throw new Error(isClosed(blocked) ? `${blocked.number} is closed` : `${blocked.number} is disputed`);
    return sendReminders(rows, tone);
  },
  remindInvoices: async (ids) => {
    await latency();
    const rows = ids.map((id) => {
      const kept = findKept(id);
      const r = receivableOf(kept);
      if (kept.voided || !r || isClosed(r)) throw new Error(`${kept.invoice.number || "That invoice"} is not open.`);
      return r;
    });
    // One picked by hand gets a friendly note even while disputed; a batch leaves disputed ones out.
    const tone: ReminderTone | undefined = rows.length === 1 ? "friendly" : undefined;
    const skipped = tone ? [] : rows.filter((r) => r.status === "disputed");
    sendReminders(
      rows.filter((r) => !skipped.includes(r)),
      tone,
    );
    if (skipped.length) throw new Error(skipped.length === 1 ? `${skipped[0]?.number} is disputed, so it got no reminder` : `${skipped.length} disputed invoices got no reminder`);
  },
  resolveDispute: async (id) => {
    await latency();
    if (findReceivable(id).status !== "disputed") throw new Error("That invoice is not disputed.");
    return changeReceivable(id, (r) => ({ ...r, note: undefined, status: "open" }), () => "Dispute resolved");
  },
  restore: async (invoices) => {
    await latency();
    const missing = invoices.find((x) => !receivablesStore.read().invoices.some((r) => r.id === x.id));
    if (missing) throw new Error(`No invoice ${missing.id}.`);
    const reopened = invoices.filter((x) => x.status !== "paid" && findReceivable(x.id).status === "paid");
    receivablesStore.update((data) => {
      const plans = { ...data.plans };
      for (const x of invoices) if (x.status !== "plan") delete plans[x.id];
      return { ...data, invoices: data.invoices.map((r) => invoices.find((x) => x.id === r.id) ?? r), plans };
    });
    await Promise.all(reopened.map((x) => noteUnpaid(x.id)));
  },
  restoreDraft: async (kept) => {
    await latency();
    if (keptStore.read().some((k) => k.id === kept.id)) throw new Error("That draft is already back.");
    if (kept.invoice.status.kind !== "draft") throw new Error("Only a draft comes back this way.");
    if (kept.invoice.number && usedNumbers().includes(kept.invoice.number)) throw new Error(`${kept.invoice.number} has been used since.`);
    // Back in its place among the rest, last changed first.
    keptStore.update((all) => {
      const at = all.findIndex((k) => k.updated < kept.updated);
      return at < 0 ? [...all, kept] : [...all.slice(0, at), kept, ...all.slice(at)];
    });
    return kept;
  },
  restoreProducts: async (ids) => {
    await latency();
    return products.archive(ids, false);
  },
  retry: async (id, result) => {
    await latency();
    if (result.ok && (!Number.isFinite(result.fee) || result.fee < 0)) throw new Error("That retry's fee can't be read.");
    const next = changePayment(id, (p) => {
      if (p.status !== "failed") throw new Error("Only a failed charge can be retried.");
      if (!result.ok) return p;
      return { ...p, failure: undefined, fee: cents(result.fee), payout: result.payout, status: "succeeded" };
    });
    // One note per charge: a later retry replaces the last one's.
    const amount = euros(readPayments().currency, next.amount);
    await inboxService.post({
      href: `/finance?view=payments&payment=${encodeURIComponent(id)}`,
      icon: result.ok ? undefined : "failed",
      key: `finance:retry:${id}`,
      module: "finance",
      read: true,
      text: result.ok ? `You retried ${possessive(next.member)} ${amount}; it went through` : `You retried ${possessive(next.member)} ${amount}; it failed again`,
      workspace: workspaceOf(next.member),
    });
    return next;
  },
  revenue: async () => {
    await latency();
    return revenueStore.read();
  },
  saveInvoiceView: async (view) => {
    await latency();
    listViewStore.update((was) => ({ ...was, ...view }));
  },
  saveInvoice: async (invoice, id) => {
    await latency();
    return put(invoice, id, (current) => (invoice.status.kind !== "draft" ? "Only a draft saves this way" : current && current.invoice.status.kind !== "draft" ? `${current.invoice.number} has gone out; correct it to change it` : null));
  },
  savePriceListState: async (state) => {
    await latency();
    products.saveState(state);
  },
  saveSnippet: async (text) => {
    await latency();
    const note = text.trim();
    if (!note) throw new Error("Write the note first.");
    return invoiceStore.update((data) => ({ ...data, snippets: data.snippets.includes(note) ? data.snippets : [...data.snippets, note] })).snippets;
  },
  saveVatNumber: async (memberId, raw) => {
    await latency();
    const vatNumber = raw.replace(/[\s.-]/g, "").toUpperCase();
    const member = billedMembers().find((m) => m.id === memberId);
    if (!member) throw new Error("That member is no longer here.");
    if (!vatFits(member.country, vatNumber)) throw new Error(`${raw} doesn't look like a VAT number from ${member.country}.`);
    invoiceStore.update((data) => ({ ...data, members: billedMembers().map((m) => (m.id === memberId ? { ...m, vatNumber } : m)) }));
  },
  scheduleInvoice: async (invoice, id) => {
    await latency();
    if (invoice.status.kind !== "scheduled") throw new Error("Pick when it goes out.");
    const problem = problemToSend(invoice, id);
    if (problem) throw new Error(problem);
    return put(invoice, id, (current) => (current && current.invoice.status.kind !== "draft" ? `${current.invoice.number} is not a draft` : null));
  },
  schedulePrice: async (id, change) => {
    await latency();
    return products.schedule(id, change);
  },
  sendCardLink: async (id) => {
    await latency();
    return changePayment(id, (p) => {
      if (p.status !== "failed") throw new Error("A card link goes only with a failed charge.");
      return { ...p, cardLinkSent: true };
    });
  },
  sendInvoice: async (invoice, id) => {
    await latency();
    const problem = problemToSend(invoice, id);
    if (problem) throw new Error(problem);
    const current = id ? findKept(id) : undefined;
    const again = Boolean(current && isSent(current));
    const kept = put({ ...invoice, status: again ? (current?.invoice.status ?? invoice.status) : { kind: "sent", viewed: false } }, id, () => null);
    return deliver(kept, invoice, again);
  },
  sendReceipts: async (ids, at) => {
    await latency();
    const when = at.trim();
    if (!when) throw new Error("Say when the receipts went.");
    if (!ids.length) throw new Error("Pick a payment first.");
    const wanted = new Set(ids);
    const { payments } = readPayments();
    const missing = ids.find((id) => !payments.some((p) => p.id === id));
    if (missing) throw new Error(`No payment ${missing}.`);
    const unpaid = payments.find((p) => wanted.has(p.id) && p.status !== "succeeded");
    if (unpaid) throw new Error(`${possessive(unpaid.member)} payment isn't paid, so it has no receipt.`);
    const next = paymentsStore.update((data) => ({ ...data, payments: data.payments.map((p) => (wanted.has(p.id) ? { ...p, receipts: [...(p.receipts ?? []), when] } : p)) }));
    return next.payments.filter((p) => wanted.has(p.id));
  },
  updateProduct: async (product) => {
    await latency();
    return products.update(product);
  },
  undoRefund: async (id, refund) => {
    await latency();
    let place = 0;
    const next = changePayment(id, (p) => {
      const refunds = p.refunds ?? [];
      const at = refunds.findLastIndex((r) => sameRefund(r, { ...refund, amount: cents(refund.amount), reason: refund.reason.trim() }));
      if (at < 0) throw new Error("That refund is no longer on the payment.");
      place = at + 1;
      const left = refunds.filter((_, i) => i !== at);
      return { ...p, refunds: left.length ? left : undefined };
    });
    await inboxService.withdraw(`finance:refund:${id}:${place}`);
    return next;
  },
  undoSend: async (id, invoice) => {
    await latency();
    const current = findKept(id);
    if (!isSent(current)) throw new Error(`${current.invoice.number} was not sent.`);
    const last = current.sends?.at(-1);
    if (!last) throw new Error(`${current.invoice.number} can no longer be taken back.`);
    applyReceivables(last.map(({ id: rid, was }) => ({ id: rid, next: was })));
    return keep({ ...current, activity: did("edited"), sends: current.sends?.slice(0, -1), invoice: { ...invoice, status: invoice.status.kind === "draft" ? invoice.status : current.invoice.status }, updated: stamp() });
  },
  updateDispute: async (id, dispute) => {
    await latency();
    const wasLost = Boolean(findPayment(id).dispute?.lost);
    const next = changePayment(id, (p) => {
      if (p.status !== "disputed" || !p.dispute) throw new Error("This payment has no dispute.");
      if (dispute.sent && !dispute.evidence?.length) throw new Error("Pick at least one piece of evidence.");
      return { ...p, dispute };
    });
    // Accepting loses the dispute and the money goes back; undoing the accept takes the note back too.
    const key = `finance:dispute-lost:${id}`;
    if (dispute.lost && !wasLost) {
      await inboxService.post({
        href: `/finance?view=payments&payment=${encodeURIComponent(id)}`,
        icon: "failed",
        key,
        module: "finance",
        read: true,
        text: `You accepted ${possessive(next.member)} dispute; ${euros(readPayments().currency, next.amount)} went back`,
        workspace: workspaceOf(next.member),
      });
    } else if (!dispute.lost && wasLost) await inboxService.withdraw(key);
    return next;
  },
  voidInvoice: async (id) => {
    await latency();
    const kept = findKept(id);
    const r = receivableOf(kept);
    if (kept.voided) throw new Error(`${kept.invoice.number} is already void.`);
    if (kept.invoice.kind !== "invoice" || !isSent(kept)) throw new Error("Only an invoice that went out can be voided.");
    if ((r && isClosed(r)) || listStatusOf(kept, r) === "paid") throw new Error(`${kept.invoice.number} is closed.`);
    if (r) applyReceivables([{ id: r.id, next: null }]);
    const voided = keep({ ...kept, activity: did("voided"), voided: demoWallNow(), updated: stamp() });
    const member = billedMembers().find((m) => m.id === kept.invoice.memberId);
    await inboxService.post({ href: invoiceHref(id), key: `finance:void:${id}`, module: "finance", read: true, text: `You voided ${kept.invoice.number}`, workspace: workspaceAt(member?.location) });
    return voided;
  },
  writeOff: async (id, amount) => {
    await latency();
    const current = findReceivable(id);
    if (Math.round(amount) !== Math.round(owedOn(current))) throw new Error(`What is owed on ${current.number} changed; open it again.`);
    const next = changeReceivable(id, (r) => ({ ...r, status: "written-off" }));
    const kept = keptFor(id);
    if (kept) keep({ ...kept, activity: did("voided") });
    return next;
  },
};
