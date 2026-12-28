"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/base/button";
import { ContentSwap } from "@/components/base/content-swap";
import { PlusIcon } from "@/components/base/icons";
import { Kbd } from "@/components/base/kbd";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control";
import { FinanceDashboard } from "@/components/screens/finance-dashboard";
import { Payments } from "@/components/screens/payments";
import { Receivables } from "@/components/screens/receivables";
import { ScreenState } from "@/features/shell/screen-state";
import { useKeys } from "@/lib/use-keys";
import { useResource } from "@/lib/use-resource";
import { InvoicesView, NEW_INVOICE } from "./invoices-view";
import { PriceListView } from "./price-list-view";
import { financeService } from "./service";
import { setParam, useSaver } from "@/lib/use-saver";

const VIEWS = [
  { id: "payments", key: "1", label: "Payments" },
  { id: "receivables", key: "2", label: "Receivables" },
  { id: "revenue", key: "3", label: "Revenue" },
  { id: "invoices", key: "4", label: "Invoices" },
  { id: "prices", key: "5", label: "Price list" },
] as const;
type View = (typeof VIEWS)[number]["id"];

const DEFAULT_VIEW: View = "payments";
const isView = (value: string | null): value is View => VIEWS.some((v) => v.id === value);
/** What each view keeps in the address so a reload lands on it: the open record, or the invoices filter. */
const OPEN = { invoices: "show", payments: "payment", prices: "product", receivables: "invoice" } as const;
/** Library screens draw their own card; inside the app frame they fill the area instead. */
const FILL = "min-h-0 flex-1 rounded-none border-0";

/** A letter typed inside an open menu or list picks from it, not from finance. */
const unlessPicking = (run: () => void) => () => {
  if (!document.activeElement?.closest("[role=menu], [role=listbox]")) run();
};

const loadPayments = () => financeService.payments();
const loadReceivables = () => financeService.receivables();
const loadRevenue = () => financeService.revenue();

function PaymentsView({ openId }: { openId?: string }) {
  const resource = useResource(loadPayments);
  const save = useSaver(resource.reload);
  return (
    <ScreenState resource={resource}>
      {(data) => (
        <Payments
          {...data}
          className={FILL}
          initialPaymentId={openId}
          onDisputeChange={(id, dispute) => save(() => financeService.updateDispute(id, dispute))}
          onRefund={(id, refund) => save(() => financeService.refund(id, refund))}
          onRefundUndo={(id, refund) => save(() => financeService.undoRefund(id, refund))}
          onRetry={(id, result) => save(() => financeService.retry(id, result))}
          onSelect={(id) => setParam(OPEN.payments, id)}
          onSendCardLink={(id) => save(() => financeService.sendCardLink(id))}
          onSendReceipts={(ids, at) => save(() => financeService.sendReceipts(ids, at))}
        />
      )}
    </ScreenState>
  );
}

function ReceivablesView({ openId }: { openId?: string }) {
  const resource = useResource(loadReceivables);
  const save = useSaver(resource.reload);
  return (
    <ScreenState resource={resource}>
      {(data) => (
        <Receivables
          {...data}
          className={FILL}
          initialInvoiceId={openId}
          onDispute={(id, reason) => save(() => financeService.dispute(id, reason))}
          onPlan={(id, installments) => save(() => financeService.plan(id, installments))}
          onRecordPayment={(id, amount) => save(() => financeService.recordPayment(id, amount))}
          onRemind={(ids, tone) => save(() => financeService.remind(ids, tone))}
          onResolveDispute={(id) => save(() => financeService.resolveDispute(id))}
          onSelect={(id) => setParam(OPEN.receivables, id)}
          onUndo={(invoices) => save(() => financeService.restore(invoices))}
          onWriteOff={(id, amount) => save(() => financeService.writeOff(id, amount))}
        />
      )}
    </ScreenState>
  );
}

function RevenueView() {
  const resource = useResource(loadRevenue);
  return <ScreenState resource={resource}>{(data) => <FinanceDashboard {...data} className={`${FILL} h-auto`} />}</ScreenState>;
}

/**
 * Money coming in: payments taken, invoices still owed, recurring
 * revenue, every invoice kept from the editor and the prices behind them,
 * one view at a time. The view lives in `?view=` so a link or a reload
 * keeps it; 1 to 5 switch, N starts an invoice.
 */
export function FinanceScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const asked = params.get("view");
  const view: View = isView(asked) ? asked : DEFAULT_VIEW;

  // The native history API keeps useSearchParams in sync without a round trip.
  // A record open in one view means nothing in another, so switching drops it.
  const show = React.useCallback((next: View) => {
    const url = new URL(window.location.href);
    if (next === DEFAULT_VIEW) url.searchParams.delete("view");
    else url.searchParams.set("view", next);
    for (const name of Object.values(OPEN)) url.searchParams.delete(name);
    window.history.replaceState(null, "", url);
  }, []);

  useKeys({
    ...Object.fromEntries(VIEWS.map((v) => [v.key, unlessPicking(() => v.id !== view && show(v.id))])),
    // In the price list, N makes a product there instead.
    n: unlessPicking(() => view !== "prices" && router.push(NEW_INVOICE)),
  });

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b px-3 py-2">
        <SegmentedControl aria-label="Finance view" onValueChange={(v) => isView(v) && show(v)} value={view}>
          {VIEWS.map((v) => (
            <SegmentedControlItem aria-keyshortcuts={v.key} key={v.id} size="sm" value={v.id}>
              {v.label}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
        <div className="ml-auto flex items-center gap-1.5">
          <Button aria-keyshortcuts="N" aria-label="New invoice" render={<Link href={NEW_INVOICE} />} size="sm" variant="outline">
            <PlusIcon className="size-3.5" />
            <span className="max-sm:hidden">New invoice</span>
            <Kbd className="max-sm:hidden">N</Kbd>
          </Button>
        </div>
      </div>
      <ContentSwap className="flex min-h-0 flex-1 flex-col overflow-y-auto" id={view}>
        {view === "payments" ? (
          <PaymentsView openId={params.get(OPEN.payments) ?? undefined} />
        ) : view === "receivables" ? (
          <ReceivablesView openId={params.get(OPEN.receivables) ?? undefined} />
        ) : view === "invoices" ? (
          <InvoicesView show={params.get(OPEN.invoices)} />
        ) : view === "prices" ? (
          <PriceListView openId={params.get(OPEN.prices)} />
        ) : (
          <RevenueView />
        )}
      </ContentSwap>
    </div>
  );
}
