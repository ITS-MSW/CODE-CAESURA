import type { FinanceDashboardProps } from "@/components/screens/finance-dashboard";
import type { InvoiceEditorProps } from "@/components/screens/invoice-editor";
import type { Payment, PaymentsProps } from "@/components/screens/payments";
import type { Receivable, ReceivablesProps } from "@/components/screens/receivables";
import { financeDashboard } from "@/demo/screens/finance-dashboard";
import { invoiceEditor } from "@/demo/screens/invoice-editor";
import { payments as paymentsDemo } from "@/demo/screens/payments";
import { receivables as receivablesDemo } from "@/demo/screens/receivables";
import { createMockStore, latency } from "@/lib/mock/store";

export type PaymentsData = Omit<PaymentsProps, "className">;
export type ReceivablesData = Omit<ReceivablesProps, "className">;
export type RevenueData = Omit<FinanceDashboardProps, "className">;
export type InvoiceDraftData = Omit<InvoiceEditorProps, "className">;

export interface RefundInput {
  amount: number;
  reason: string;
}

/** What billing needs from a backend. Swap `billingService` for a real one. */
export interface BillingService {
  /** Payments, newest first. A payment still arriving comes as `incoming`. */
  payments(): Promise<PaymentsData>;
  payment(id: string): Promise<Payment>;
  /** Gives back all or part of a paid payment. */
  refund(id: string, input: RefundInput): Promise<Payment>;
  receivables(): Promise<ReceivablesData>;
  markPaid(id: string): Promise<Receivable>;
  /** Records a reminder sent today to the invoice's contact. */
  remind(id: string): Promise<Receivable>;
  /** Recurring revenue month by month, and the biggest payers. */
  revenue(): Promise<RevenueData>;
  /** What a new invoice starts from: members, catalog, and numbers that run on from every invoice issued. */
  invoiceDraft(): Promise<InvoiceDraftData>;
}

type PaymentsState = PaymentsData & { arrived?: boolean };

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
    // The live payment arrives once; from the next visit on it is a settled row.
    if (data.incoming && !data.arrived) {
      paymentsStore.write({ ...data, arrived: true });
      const { arrived: _, ...shown } = data;
      return shown;
    }
    if (data.incoming) {
      const { incoming, arrived: _, ...rest } = data;
      const settled: Payment = { ...incoming, at: `Today, ${incoming.at}`, fee: cents(incoming.amount * 0.015), payout: "Dec 30", status: "succeeded" };
      const next = { ...rest, payments: [settled, ...rest.payments] };
      paymentsStore.write(next);
      return next;
    }
    return data;
  },
  receivables: async () => {
    await latency();
    return receivablesStore.read();
  },
  refund: async (id, { amount, reason }) => {
    await latency();
    const payment = findPayment(id);
    const { currency, now } = paymentsStore.read();
    if (payment.status !== "succeeded") throw new Error("Only paid payments can be refunded");
    if (!Number.isFinite(amount) || amount <= 0) throw new Error("Enter an amount above zero");
    const left = cents(payment.amount - refundedOf(payment));
    if (left <= 0) throw new Error("This payment is already fully refunded");
    if (cents(amount) > left) throw new Error(`That is more than the ${euros(currency, left)} left to refund`);
    if (!reason.trim()) throw new Error("Give a reason for the refund");
    const next: Payment = { ...payment, refunds: [...(payment.refunds ?? []), { amount: cents(amount), at: `Today, ${now}`, reason: reason.trim() }] };
    paymentsStore.update((data) => ({ ...data, payments: data.payments.map((p) => (p.id === id ? next : p)) }));
    return next;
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
