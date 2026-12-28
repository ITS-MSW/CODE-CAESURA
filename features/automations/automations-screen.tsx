"use client";

import { useSearchParams } from "next/navigation";
import * as React from "react";
import { ContentSwap } from "@/components/base/content-swap";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control";
import { useKeys } from "@/lib/use-keys";
import { WorkflowsView } from "./workflows-view";

const VIEWS = [
  { id: "workflows", key: "1", label: "Workflows" },
] as const;
type View = (typeof VIEWS)[number]["id"];

const DEFAULT_VIEW: View = "workflows";
const isView = (value: string | null): value is View => VIEWS.some((v) => v.id === value);
/** What each view keeps in the address, dropped on the way to another. */
const OWN: string[] = [];

const unlessPicking = (run: () => void) => () => {
  if (!document.activeElement?.closest("[role=menu], [role=listbox]")) run();
};

/**
 * Automations, one view at a time: the workflows that run the buildings
 * and the money, the agents' runs, and what they wait on a person for.
 * The view lives in `?view=`; 1 to 3 switch. A link naming a run or an
 * agent the screen didn't open itself opens it fresh.
 */
export function AutomationsScreen() {
  const params = useSearchParams();
  const asked = params.get("view");
  const view: View = isView(asked) ? asked : DEFAULT_VIEW;

  const show = React.useCallback((next: View) => {
    const url = new URL(window.location.href);
    if (next === DEFAULT_VIEW) url.searchParams.delete("view");
    else url.searchParams.set("view", next);
    for (const name of OWN) url.searchParams.delete(name);
    window.history.replaceState(null, "", url);
  }, []);
  useKeys(Object.fromEntries(VIEWS.map((v) => [v.key, unlessPicking(() => v.id !== view && show(v.id))])));

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b px-3 py-2">
        <div className="scrollbar-none -my-1 flex min-w-0 items-center gap-2 overflow-x-auto overflow-y-hidden py-1">
          <SegmentedControl aria-label="Automations view" onValueChange={(v) => isView(v) && show(v)} value={view}>
            {VIEWS.map((v) => (
              <SegmentedControlItem aria-keyshortcuts={v.key} key={v.id} size="sm" value={v.id}>
                {v.label}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        </div>
      </div>
      <ContentSwap className="flex min-h-0 flex-1 flex-col" id={view}>
        <WorkflowsView />
      </ContentSwap>
    </div>
  );
}
