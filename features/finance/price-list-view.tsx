"use client";

import * as React from "react";
import type { DataViewState } from "@/components/blocks/data-view";
import { PriceList } from "@/components/screens/price-list";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { setParam, useSaver } from "@/lib/use-saver";
import { financeService, type PriceListData } from "./service";

/** How long the list rests before its view is kept, so a run of filter clicks saves once. */
const KEEP_AFTER_MS = 500;

const load = () => financeService.priceList();

/**
 * What Meridian Works sells and for how much, in the library's Price
 * List. The open product lives in `?product=` ("new" for a new one); the
 * list's filters and columns are kept on the device; every change is
 * stored through the finance service, and the invoice editor's catalog
 * offers what is on sale here.
 */
export function PriceListView({ openId }: { openId: string | null }) {
  const resource = useResource(load);
  return <ScreenState resource={resource}>{(data) => <Loaded data={data} openId={openId} reload={resource.reload} />}</ScreenState>;
}

function Loaded({ data, openId, reload }: { data: PriceListData; openId: string | null; reload: () => void }) {
  const save = useSaver(reload);
  const { state, ...list } = data;
  // Read once: the list owns what is open from here on, and says so through onOpenChange.
  const [initialOpen] = React.useState(() => (openId === "new" || data.products.some((p) => p.id === openId) ? openId : null));

  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const keepState = (next: DataViewState) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => save(() => financeService.savePriceListState(next)), KEEP_AFTER_MS);
  };
  React.useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <PriceList
      {...list}
      className="min-h-0 flex-1 rounded-none border-0"
      initialProductId={initialOpen}
      initialState={state}
      onArchive={(ids) => save(() => financeService.archiveProducts(ids))}
      onCreate={(product) => save(() => financeService.createProduct(product))}
      onDuplicate={(id, copy) => save(() => financeService.duplicateProduct(id, copy))}
      onOpenChange={(id) => setParam("product", id)}
      onRestore={(ids) => save(() => financeService.restoreProducts(ids))}
      onSchedulePrice={(id, change) => save(() => financeService.schedulePrice(id, change))}
      onStateChange={keepState}
      onUpdate={(product) => save(() => financeService.updateProduct(product))}
    />
  );
}
