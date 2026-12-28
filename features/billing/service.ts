import type { FinanceDashboardProps } from "@/components/screens/finance-dashboard";
import type { InvoiceEditorProps } from "@/components/screens/invoice-editor";
import type { Payment, PaymentDispute, PaymentRefund, PaymentRetry, PaymentsProps } from "@/components/screens/payments";
import type { Receivable, ReceivablesProps } from "@/components/screens/receivables";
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
  markPaid(id: string): Promise<Receivable>;
  /** Records a reminder sent today to the invoice's contact. */
  remind(id: string): Promise<Receivable>;
  /** Recurring revenue month by month, and the biggest payers. */
  revenue(): Promise<RevenueData>;
  /** What a new invoice starts from: members, catalog, and numbers that run on from every invoice issued. */
  invoiceDraft(): Promise<InvoiceDraftData>;
}

/** Receipts sent, by payment, as when they went. */
type PaymentsState = PaymentsData & { receipts?: Record<string, string[]> };

const paymentsStore = createMockStore<PaymentsState>("billing:payments", () => paymentsDemo);
const receivablesStore = createMockStore<ReceivablesData>("billing:receivables", () => receivablesDemo);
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

function changeReceivable(id: string, change: (r: Receivable, today: string) => Receivable) {
  let next: Receivable | undefined;
  receivablesStore.update((data) => ({
    ...data,
    invoices: data.invoices.map((r) => {
      if (r.id !== id) return r;
      next = change(r, data.today);
      return next;
    }),
  }));
  if (!next) throw new Error(`No invoice ${id}`);
  return next;
}

export const billingService: BillingService = {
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
  markPaid: async (id) => {
    await latency();
    return changeReceivable(id, (r) => {
      if (r.status === "paid") throw new Error(`${r.number} is already paid`);
      if (r.status === "written-off") throw new Error(`${r.number} was written off`);
      return { ...r, status: "paid" };
    });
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
  retry: async (id, result) => {
    await latency();
    return changePayment(id, (p) => {
      if (p.status !== "failed") throw new Error("Only a failed charge can be retried");
      if (!result.ok) return p;
      return { ...p, failure: undefined, fee: result.fee, payout: result.payout, status: "succeeded" };
    });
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
  receivables: async () => {
    await latency();
    return receivablesStore.read();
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
  remind: async (id) => {
    await latency();
    return changeReceivable(id, (r, today) => {
      if (r.status === "paid" || r.status === "written-off") throw new Error(`${r.number} is closed`);
      return { ...r, reminded: shortDate(today) };
    });
  },
  revenue: async () => {
    await latency();
    return revenueStore.read();
  },
};
