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
import { isTypingTarget } from "@/hooks/use-theme-hotkey";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { InvoicesMenu } from "./invoices-menu";
import { billingService } from "./service";
import { setParam, useSaver } from "@/lib/use-saver";

const VIEWS = [
  { id: "payments", key: "1", label: "Payments" },
  { id: "receivables", key: "2", label: "Receivables" },
  { id: "revenue", key: "3", label: "Revenue" },
] as const;
type View = (typeof VIEWS)[number]["id"];

const DEFAULT_VIEW: View = "payments";
const NEW_INVOICE = "/billing/invoices/new";
const isView = (value: string | null): value is View => VIEWS.some((v) => v.id === value);
/** The open record of each view, kept in the address so a reload lands on it. */
const OPEN = { payments: "payment", receivables: "invoice" } as const;
/** Library screens draw their own card; inside the app frame they fill the area instead. */
const FILL = "min-h-0 flex-1 rounded-none border-0";

const loadPayments = () => billingService.payments();
const loadReceivables = () => billingService.receivables();
const loadRevenue = () => billingService.revenue();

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
          onDisputeChange={(id, dispute) => save(() => billingService.updateDispute(id, dispute))}
          onRefund={(id, refund) => save(() => billingService.refund(id, refund))}
          onRefundUndo={(id, refund) => save(() => billingService.undoRefund(id, refund))}
          onRetry={(id, result) => save(() => billingService.retry(id, result))}
          onSelect={(id) => setParam(OPEN.payments, id)}
          onSendCardLink={(id) => save(() => billingService.sendCardLink(id))}
          onSendReceipts={(ids) => save(() => billingService.sendReceipts(ids))}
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
          onDispute={(id, reason) => save(() => billingService.dispute(id, reason))}
          onPlan={(id, installments) => save(() => billingService.plan(id, installments))}
          onRecordPayment={(id, amount) => save(() => billingService.recordPayment(id, amount))}
          onRemind={(ids, tone) => save(() => billingService.remind(ids, tone))}
          onResolveDispute={(id) => save(() => billingService.resolveDispute(id))}
          onSelect={(id) => setParam(OPEN.receivables, id)}
          onUndo={(invoices) => save(() => billingService.restore(invoices))}
          onWriteOff={(id, amount) => save(() => billingService.writeOff(id, amount))}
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
 * Money coming in: payments taken, invoices still owed and recurring
 * revenue, one view at a time. The view lives in `?view=` so a link or a
 * reload keeps it; 1, 2 and 3 switch, N starts an invoice.
 */
export function BillingScreen() {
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

  // G then a letter belongs to the app frame, so a letter right after G is not ours.
  const lastG = React.useRef(0);
  const onKey = React.useEffectEvent((e: KeyboardEvent) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.repeat || isTypingTarget(e.target)) return;
    if (e.target instanceof HTMLElement && e.target.closest("[role='dialog'], [role='menu'], [role='listbox']")) return;
    const key = e.key.toLowerCase();
    if (key === "g") {
      lastG.current = e.timeStamp;
      return;
    }
    const target = VIEWS.find((v) => v.key === key);
    if (target) {
      e.preventDefault();
      if (target.id !== view) show(target.id);
    } else if (key === "n" && e.timeStamp - lastG.current > 1200) {
      e.preventDefault();
      router.push(NEW_INVOICE);
    }
  });
  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b px-3 py-2">
        <SegmentedControl aria-label="Billing view" onValueChange={(v) => isView(v) && show(v)} value={view}>
          {VIEWS.map((v) => (
            <SegmentedControlItem aria-keyshortcuts={v.key} key={v.id} size="sm" value={v.id}>
              {v.label}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
        <div className="ml-auto flex items-center gap-1.5">
          <InvoicesMenu />
          <Button aria-keyshortcuts="N" aria-label="New invoice" render={<Link href={NEW_INVOICE} />} size="sm" variant="outline">
            <PlusIcon className="size-3.5" />
            <span className="max-sm:hidden">New invoice</span>
            <Kbd className="max-sm:hidden">N</Kbd>
          </Button>
        </div>
      </div>
      <ContentSwap className="flex min-h-0 flex-1 flex-col overflow-y-auto" id={view}>
        {view === "payments" ? <PaymentsView openId={params.get(OPEN.payments) ?? undefined} /> : view === "receivables" ? <ReceivablesView openId={params.get(OPEN.receivables) ?? undefined} /> : <RevenueView />}
      </ContentSwap>
    </div>
  );
}
