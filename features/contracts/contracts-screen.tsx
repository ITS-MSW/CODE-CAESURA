"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/base/button";
import { ContentSwap } from "@/components/base/content-swap";
import { PlusIcon } from "@/components/base/icons";
import { Kbd } from "@/components/base/kbd";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control";
import { useKeys } from "@/lib/use-keys";
import { ContractsView } from "./contracts-view";
import { newContractHref, newQuoteHref } from "./links";
import { QuotesView } from "./quotes-view";
import { PageBar } from "@/features/shell/page-actions";

const VIEWS = [
  { id: "quotes", key: "1", label: "Quotes", new: "New quote", href: newQuoteHref() },
  { id: "contracts", key: "2", label: "Contracts", new: "New contract", href: newContractHref() },
] as const;
type View = (typeof VIEWS)[number]["id"];
const DEFAULT_VIEW: View = "quotes";
const isView = (value: string | null): value is View => VIEWS.some((v) => v.id === value);

/** A letter typed inside an open menu or list picks from it, not from the page. */
const unlessPicking = (run: () => void) => () => {
  if (!document.activeElement?.closest("[role=menu], [role=listbox]")) run();
};

/**
 * Quotes and the contracts they become, one list at a time. The list
 * lives in `?view=` so a link or a reload keeps it; 1 and 2 switch, N
 * starts a quote or a contract, whichever list is open.
 */
export function ContractsScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const asked = params.get("view");
  const view: View = isView(asked) ? asked : DEFAULT_VIEW;
  const current = VIEWS.find((v) => v.id === view) ?? VIEWS[0];

  // The native history API keeps useSearchParams in sync without a round trip.
  const show = React.useCallback((next: View) => {
    const url = new URL(window.location.href);
    if (next === DEFAULT_VIEW) url.searchParams.delete("view");
    else url.searchParams.set("view", next);
    window.history.replaceState(null, "", url);
  }, []);

  useKeys({
    ...Object.fromEntries(VIEWS.map((v) => [v.key, unlessPicking(() => v.id !== view && show(v.id))])),
    n: unlessPicking(() => router.push(current.href)),
  });

  return (
    <div className="flex h-full flex-col">
      <PageBar
        actions={
          <Button aria-keyshortcuts="N" aria-label={current.new} className="shrink-0" render={<Link href={current.href} />} size="sm">
            <PlusIcon className="size-3.5" />
            <span className="max-lg:hidden">{current.new}</span>
            <Kbd className="max-lg:hidden">N</Kbd>
          </Button>
        }
        nav={
          <SegmentedControl aria-label="Contracts view" onValueChange={(v) => isView(v) && show(v)} value={view}>
            {VIEWS.map((v) => (
              <SegmentedControlItem aria-keyshortcuts={v.key} key={v.id} size="sm" value={v.id}>
                {v.label}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        }
      />
      <ContentSwap className="flex min-h-0 flex-1 flex-col overflow-y-auto" id={view}>
        {view === "contracts" ? <ContractsView /> : <QuotesView />}
      </ContentSwap>
    </div>
  );
}
