"use client";

import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "@/components/base/toast";
import type { DataViewState } from "@/components/blocks/data-view";
import { InvoiceList, type InvoiceListTab } from "@/components/blocks/invoice-list";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { setParam, useSaver } from "@/lib/use-saver";
import { financeService, type InvoiceListData, type InvoiceListView, type StoredInvoice } from "./service";

export const NEW_INVOICE = "/finance/invoices/new";
export const invoicePath = (id: string) => `/finance/invoices/${encodeURIComponent(id)}`;

const TABS = new Set<string>(["drafts", "scheduled", "sent", "credit"] satisfies InvoiceListTab[]);
/** Older links named one tab in the singular. */
const OLD_TABS: Record<string, InvoiceListTab> = { draft: "drafts" };
const tabsFrom = (show: string | null) => [...new Set((show ?? "").split(",").map((t) => OLD_TABS[t] ?? t))].filter((t): t is InvoiceListTab => TABS.has(t));
/** The list keeps its tabs as a filter named so; they live in the address, not in what is kept. */
const TAB_FILTER = "show";
const withoutTabs = (state: Partial<DataViewState> | undefined): Partial<DataViewState> | undefined => {
  if (!state?.filters?.[TAB_FILTER]) return state;
  const { [TAB_FILTER]: _, ...filters } = state.filters;
  return { ...state, filters };
};
/** How long the list rests before its view is kept, so a run of filter clicks saves once. */
const KEEP_AFTER_MS = 500;

/** Hands a file to the browser as a download. */
function download(file: Blob, name: string) {
  const href = URL.createObjectURL(file);
  Object.assign(document.createElement("a"), { download: name, href }).click();
  // The browser has the file once the click is handled.
  setTimeout(() => URL.revokeObjectURL(href), 0);
}

const load = () => financeService.invoiceList();

/**
 * Every invoice and credit note finance keeps, from first draft to paid
 * or void, in the library's Invoice List: tabs in `?show=`, filters, sort,
 * columns and saved views kept on the device, and every action stored
 * through the finance service.
 */
export function InvoicesView({ show }: { show: string | null }) {
  const resource = useResource(load);
  return <ScreenState resource={resource}>{(data) => <Loaded data={data} reload={resource.reload} tabs={tabsFrom(show)} />}</ScreenState>;
}

function Loaded({ data, tabs, reload }: { data: InvoiceListData; tabs: InvoiceListTab[]; reload: () => void }) {
  const router = useRouter();
  const save = useSaver(reload);
  const [initial] = React.useState(() => ({ state: withoutTabs(data.view.state), tabs }));
  // A deleted draft comes back exactly as it went.
  const deleted = React.useRef(new Map<string, StoredInvoice>());
  const fetching = React.useRef(false);

  const pending = React.useRef<InvoiceListView>({});
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const keepView = (change: InvoiceListView) => {
    pending.current = { ...pending.current, ...change };
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const view = pending.current;
      pending.current = {};
      save(() => financeService.saveInvoiceView(view));
    }, KEEP_AFTER_MS);
  };
  React.useEffect(() => () => clearTimeout(timer.current), []);

  const downloadAll = async (ids: string[]) => {
    if (fetching.current) return;
    fetching.current = true;
    try {
      const files = await Promise.all(ids.map((id) => financeService.invoiceFile(id)));
      for (const { file, name } of files) download(file, name);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "That PDF didn't download.");
    } finally {
      fetching.current = false;
    }
  };

  return (
    <InvoiceList
      className="min-h-0 flex-1 p-3"
      currency={data.currency}
      initialState={initial.state}
      initialTabs={initial.tabs}
      initialViewId={data.view.viewId}
      initialViews={data.view.views}
      invoices={data.invoices}
      now={data.now}
      onDelete={(id) =>
        save(async () => {
          deleted.current.set(id, await financeService.deleteDraft(id));
        })
      }
      onDownload={downloadAll}
      onDuplicate={(id) =>
        save(async () => {
          const copy = await financeService.duplicateInvoice(id);
          router.push(invoicePath(copy.id));
        })
      }
      onMarkPaid={(ids) => save(() => financeService.markPaid(ids))}
      onMarkUnpaid={(ids) => save(() => financeService.markUnpaid(ids))}
      onOpen={(id) => router.push(invoicePath(id))}
      onRemind={(ids) => save(() => financeService.remindInvoices(ids))}
      onRestore={(item) =>
        save(async () => {
          const kept = deleted.current.get(item.id);
          if (!kept) throw new Error("That draft can no longer come back.");
          await financeService.restoreDraft(kept);
          deleted.current.delete(item.id);
        })
      }
      onStateChange={(state) => keepView({ state: withoutTabs(state) })}
      onTabsChange={(next) => setParam("show", next.length ? next.join(",") : null)}
      onViewChange={(viewId) => keepView({ viewId })}
      onViewsChange={(views) => keepView({ views })}
      onVoid={(id) => save(() => financeService.voidInvoice(id))}
      trends={data.trends}
    />
  );
}
