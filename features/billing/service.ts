import type { FinanceDashboardProps } from "@/components/screens/finance-dashboard";
import type { InvoiceEditorProps } from "@/components/screens/invoice-editor";
import type { Payment, PaymentDispute, PaymentRefund, PaymentRetry, PaymentsProps } from "@/components/screens/payments";
import type { PlanInstallment, Receivable, ReceivablesProps, ReminderTone } from "@/components/screens/receivables";
import { financeDashboard } from "@/demo/screens/finance-dashboard";
import { invoiceEditor } from "@/demo/screens/invoice-editor";
import { payments as paymentsDemo } from "@/demo/screens/payments";
import { receivables as receivablesDemo } from "@/demo/screens/receivables";
import { createMockStore, latency } from "@/lib/mock/store";

/** What a screen is drawn from: its props without callbacks, initial view state and styling. */
type ScreenData<P> = { [K in keyof P as K extends `on${string}` | `initial${string}` | "className" ? never : K]: P[K] };

export type PaymentsData = ScreenData<PaymentsProps>;
export type ReceivablesData = ScreenData<ReceivablesProps>;
export type RevenueData = ScreenData<FinanceDashboardProps>;
export type InvoiceDraftData = ScreenData<InvoiceEditorProps>;

/** What billing needs from a backend. Swap `billingService` for a real one. */
export interface BillingService {
  /** Payments, newest first. A payment still arriving comes as `incoming`. */
  payments(): Promise<PaymentsData>;
  payment(id: string): Promise<Payment>;
  /** Gives back all or part of a paid payment. */
  refund(id: string, refund: PaymentRefund): Promise<Payment>;
  /** Takes back a refund just made, as undo does. */
  undoRefund(id: string, refund: PaymentRefund): Promise<Payment>;
  /** Records how a retried failed charge ended; a failed retry changes nothing. */
  retry(id: string, result: PaymentRetry): Promise<Payment>;
  /** Records that a card update link went to the member of a failed payment. */
  sendCardLink(id: string): Promise<Payment>;
  /** Stores a dispute as it now stands: evidence sent or taken back, accepted, or the accept undone. */
  updateDispute(id: string, dispute: PaymentDispute): Promise<Payment>;
  /** Records receipts sent for these payments. */
  sendReceipts(ids: string[]): Promise<void>;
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
  /** What a new invoice starts from: members, catalog, and numbers that run on from every invoice issued. */
  invoiceDraft(): Promise<InvoiceDraftData>;
}

/** Receipts sent, by payment, as when they went. */
type PaymentsState = PaymentsData & { receipts?: Record<string, string[]> };

const paymentsStore = createMockStore<PaymentsState>("billing:payments", () => paymentsDemo);
/** Payment plans, by invoice, beside what the screen shows. */
type ReceivablesState = ReceivablesData & { plans?: Record<string, PlanInstallment[]> };

const receivablesStore = createMockStore<ReceivablesState>("billing:receivables", () => receivablesDemo);
const revenueStore = createMockStore<RevenueData>("billing:revenue", () => financeDashboard);
const invoiceStore = createMockStore<InvoiceDraftData>("billing:invoice-draft", () => invoiceEditor);

const cents = (n: number) => Math.round(n * 100) / 100;
const refundedOf = (p: Payment) => (p.refunds ?? []).reduce((n, r) => n + r.amount, 0);
const euros = (currency: string, n: number) => new Intl.NumberFormat("en-IE", { currency, maximumFractionDigits: 2, minimumFractionDigits: Number.isInteger(n) ? 0 : 2, style: "currency" }).format(n);
const shortDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { day: "numeric", month: "short", timeZone: "UTC" });

/** The next number in a run, past every number already used with that prefix. */
function nextInRun(run: { prefix: string; next: number }, used: string[]) {
  const taken = used.filter((n) => n.startsWith(run.prefix)).map((n) => Number(n.slice(run.prefix.length)));
  return Math.max(run.next, ...taken.filter(Number.isFinite).map((n) => n + 1));
}

function findPayment(id: string) {
  const payment = paymentsStore.read().payments.find((p) => p.id === id);
  if (!payment) throw new Error(`No payment ${id}`);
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
  if (!invoice) throw new Error(`No invoice ${id}`);
  return invoice;
}

/** Changes one open invoice and adds what happened to its history, dated today. */
function changeReceivable(id: string, change: (r: Receivable, data: ReceivablesState) => Receivable, event?: (r: Receivable, data: ReceivablesState) => string) {
  const current = findReceivable(id);
  const data = receivablesStore.read();
  if (isClosed(current)) throw new Error(`${current.number} is closed`);
  const changed = change(current, data);
  const text = event?.(current, data);
  const next: Receivable = text ? { ...changed, history: [...(current.history ?? []), { text, when: shortDate(data.today) }] } : changed;
  receivablesStore.update((all) => ({ ...all, invoices: all.invoices.map((r) => (r.id === id ? next : r)) }));
  return next;
}

export const billingService: BillingService = {
  dispute: async (id, reason) => {
    await latency();
    if (!reason.trim()) throw new Error("Pick why it is disputed");
    return changeReceivable(id, (r) => ({ ...r, note: reason.trim(), status: "disputed" }), () => `Disputed: ${reason.trim().toLowerCase()}`);
  },
  invoiceDraft: async () => {
    await latency();
    const draft = invoiceStore.read();
    // Numbers on open invoices count as used too, so a new one never repeats them.
    const used = [...new Set([...draft.used, ...receivablesStore.read().invoices.map((r) => r.number)])];
    return {
      ...draft,
      creditSequence: { ...draft.creditSequence, next: nextInRun(draft.creditSequence, used) },
      sequence: { ...draft.sequence, next: nextInRun(draft.sequence, used) },
      used,
    };
  },
  payment: async (id) => {
    await latency();
    return findPayment(id);
  },
  payments: async () => {
    await latency();
    const data = paymentsStore.read();
    const { incoming, receipts: _, ...shown } = data;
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
    if (current.status === "disputed") throw new Error(`Resolve the dispute on ${current.number} first`);
    if (installments.length < 2) throw new Error("A plan needs at least two payments");
    if (installments.some((x) => !(x.amount > 0))) throw new Error("Every payment in a plan has to be above zero");
    if (Math.round(installments.reduce((n, x) => n + x.amount, 0)) !== Math.round(owedOn(current))) throw new Error(`The plan has to add up to what is owed on ${current.number}`);
    const next = changeReceivable(id, (r) => ({ ...r, status: "plan" }), () => `Plan: ${installments.length} monthly payments from ${installments[0]?.due}`);
    receivablesStore.update((data) => ({ ...data, plans: { ...data.plans, [id]: installments } }));
    return next;
  },
  receivables: async () => {
    await latency();
    const { plans: _, ...shown } = receivablesStore.read();
    return shown;
  },
  recordPayment: async (id, amount) => {
    await latency();
    const current = findReceivable(id);
    const left = owedOn(current);
    if (!Number.isFinite(amount) || amount <= 0) throw new Error("Enter an amount above zero");
    if (amount > left) throw new Error(`Only ${whole(receivablesStore.read().currency, left)} is left on ${current.number}`);
    return changeReceivable(
      id,
      (r) => ({ ...r, paid: (r.paid ?? 0) + amount, status: amount >= left ? "paid" : r.status }),
      (_, data) => `Paid ${whole(data.currency, amount)}`,
    );
  },
  refund: async (id, refund) => {
    await latency();
    const { currency } = paymentsStore.read();
    const { amount, reason } = refund;
    return changePayment(id, (payment) => {
      if (payment.status !== "succeeded") throw new Error("Only paid payments can be refunded");
      if (!Number.isFinite(amount) || amount <= 0) throw new Error("Enter an amount above zero");
      const left = cents(payment.amount - refundedOf(payment));
      if (left <= 0) throw new Error("This payment is already fully refunded");
      if (cents(amount) > left) throw new Error(`That is more than the ${euros(currency, left)} left to refund`);
      if (!reason.trim()) throw new Error("Give a reason for the refund");
      return { ...payment, refunds: [...(payment.refunds ?? []), { ...refund, amount: cents(amount), reason: reason.trim() }] };
    });
  },
  remind: async (ids, tone) => {
    await latency();
    const rows = ids.map(findReceivable);
    const blocked = rows.find((r) => isClosed(r) || (!tone && r.status === "disputed"));
    if (blocked) throw new Error(isClosed(blocked) ? `${blocked.number} is closed` : `${blocked.number} is disputed`);
    return rows.map((r) => {
      const today = shortDate(receivablesStore.read().today);
      return changeReceivable(r.id, (x) => ({ ...x, reminded: today }), () => (tone ? TONE_TEXT[tone] : "Reminder sent"));
    });
  },
  resolveDispute: async (id) => {
    await latency();
    if (findReceivable(id).status !== "disputed") throw new Error("That invoice is not disputed");
    return changeReceivable(id, (r) => ({ ...r, note: undefined, status: "open" }), () => "Dispute resolved");
  },
  restore: async (invoices) => {
    await latency();
    const missing = invoices.find((x) => !receivablesStore.read().invoices.some((r) => r.id === x.id));
    if (missing) throw new Error(`No invoice ${missing.id}`);
    receivablesStore.update((data) => {
      const plans = { ...data.plans };
      for (const x of invoices) if (x.status !== "plan") delete plans[x.id];
      return { ...data, invoices: data.invoices.map((r) => invoices.find((x) => x.id === r.id) ?? r), plans };
    });
  },
  retry: async (id, result) => {
    await latency();
    return changePayment(id, (p) => {
      if (p.status !== "failed") throw new Error("Only a failed charge can be retried");
      if (!result.ok) return p;
      return { ...p, failure: undefined, fee: result.fee, payout: result.payout, status: "succeeded" };
    });
  },
  revenue: async () => {
    await latency();
    return revenueStore.read();
  },
  sendCardLink: async (id) => {
    await latency();
    return changePayment(id, (p) => {
      if (p.status !== "failed") throw new Error("A card link goes only with a failed charge");
      return { ...p, cardLinkSent: true };
    });
  },
  sendReceipts: async (ids) => {
    await latency();
    const { now, payments } = paymentsStore.read();
    const missing = ids.find((id) => !payments.some((p) => p.id === id));
    if (missing) throw new Error(`No payment ${missing}`);
    paymentsStore.update((data) => {
      const receipts = { ...data.receipts };
      for (const id of ids) receipts[id] = [...(receipts[id] ?? []), `Today, ${now}`];
      return { ...data, receipts };
    });
  },
  undoRefund: async (id, refund) => {
    await latency();
    return changePayment(id, (p) => {
      const refunds = p.refunds ?? [];
      const at = refunds.findLastIndex((r) => sameRefund(r, { ...refund, amount: cents(refund.amount), reason: refund.reason.trim() }));
      if (at < 0) throw new Error("That refund is no longer on the payment");
      const left = refunds.filter((_, i) => i !== at);
      return { ...p, refunds: left.length ? left : undefined };
    });
  },
  updateDispute: async (id, dispute) => {
    await latency();
    return changePayment(id, (p) => {
      if (p.status !== "disputed" || !p.dispute) throw new Error("This payment has no dispute");
      if (dispute.sent && !dispute.evidence?.length) throw new Error("Pick at least one piece of evidence");
      return { ...p, dispute };
    });
  },
  writeOff: async (id, amount) => {
    await latency();
    const current = findReceivable(id);
    if (Math.round(amount) !== Math.round(owedOn(current))) throw new Error(`What is owed on ${current.number} changed; open it again`);
    return changeReceivable(id, (r) => ({ ...r, status: "written-off" }));
  },
};
