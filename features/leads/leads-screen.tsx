"use client";

import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/base/button";
import { ContentSwap } from "@/components/base/content-swap";
import { PlusIcon } from "@/components/base/icons";
import { Kbd } from "@/components/base/kbd";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control";
import { ScreenState } from "@/features/shell/screen-state";
import { useKeys } from "@/lib/use-keys";
import { useResource } from "@/lib/use-resource";
import { setParam } from "@/lib/use-saver";
import { LeadsView } from "./leads-view";
import { leadHref } from "./links";
import { NewLead } from "./new-lead";
import { PipelineView } from "./pipeline-view";
import { leadsService } from "./service";

const VIEWS = [
  { id: "leads", key: "1", label: "Leads" },
  { id: "pipeline", key: "2", label: "Pipeline" },
] as const;
type View = (typeof VIEWS)[number]["id"];
/** Leads is the page itself: its `?view=` names a saved view of the list instead. */
const DEFAULT_VIEW: View = "leads";
/** What only the list keeps in the address, dropped on the way to another view. */
const LIST_PARAMS = ["view", "show", "layout"];

/** A letter typed inside an open menu or list picks from it, not from leads. */
const unlessPicking = (run: () => void) => () => {
  if (!document.activeElement?.closest("[role=menu], [role=listbox]")) run();
};
const loadList = () => leadsService.list();
const loadOptions = () => leadsService.wizardOptions();

/** The list, read again each time it comes into view, so changes made elsewhere show. */
function LeadsTab({ slot, onNew }: { slot: HTMLElement | null; onNew: () => void }) {
  const list = useResource(loadList);
  return <ScreenState resource={list}>{(data) => <LeadsView list={data} onNew={onNew} reload={list.reload} slot={slot} />}</ScreenState>;
}

/**
 * Everyone interested in space, one view at a time: the leads as a list
 * or board, and the same leads as a sales pipeline. `?view=pipeline`
 * opens the pipeline; 1 and 2 switch, N adds a lead and `?new=1` opens
 * the wizard once.
 */
export function LeadsScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const asked = params.get("view");
  const view: View = VIEWS.find((v) => v.id === asked && v.id !== DEFAULT_VIEW)?.id ?? DEFAULT_VIEW;
  const options = useResource(loadOptions);
  const [creating, setCreating] = React.useState(() => params.get("new") === "1");
  const [slot, setSlot] = React.useState<HTMLDivElement | null>(null);

  // `?new=1` from ⌘K or another module opens the wizard, then leaves the address.
  const wantsNew = params.get("new") === "1";
  const [followed, setFollowed] = React.useState(wantsNew);
  if (wantsNew !== followed) {
    setFollowed(wantsNew);
    if (wantsNew) setCreating(true);
  }
  React.useEffect(() => {
    if (creating) setParam("new", null);
  }, [creating]);

  // The native history API keeps useSearchParams in sync without a round trip.
  const show = (next: View) => {
    if (next === view) return;
    const url = new URL(window.location.href);
    for (const name of LIST_PARAMS) url.searchParams.delete(name);
    if (next !== DEFAULT_VIEW) url.searchParams.set("view", next);
    window.history.replaceState(null, "", url);
  };
  useKeys({ ...Object.fromEntries(VIEWS.map((v) => [v.key, unlessPicking(() => show(v.id))])), n: unlessPicking(() => setCreating(true)) }, creating);

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b px-3 py-2">
        <div className="scrollbar-none -my-1 flex min-w-0 items-center gap-2 overflow-x-auto overflow-y-hidden py-1">
          <SegmentedControl aria-label="Leads view" onValueChange={(v) => VIEWS.some((x) => x.id === v) && show(v as View)} value={view}>
            {VIEWS.map((v) => (
              <SegmentedControlItem aria-keyshortcuts={v.key} key={v.id} size="sm" value={v.id}>
                {v.label}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
          {view === "leads" && <div className="contents" ref={setSlot} />}
        </div>
        <Button aria-keyshortcuts="N" className="ml-auto shrink-0" onClick={() => setCreating(true)} size="sm" variant={view === "pipeline" ? "outline" : "default"}>
          <PlusIcon className="size-3.5" />
          <span className="max-md:hidden">New lead</span>
          <Kbd className="max-md:hidden">N</Kbd>
        </Button>
      </div>
      <ContentSwap className="flex min-h-0 flex-1 flex-col" id={view}>
        {view === "pipeline" ? (
          <PipelineView />
        ) : (
          <LeadsTab onNew={() => setCreating(true)} slot={slot} />
        )}
      </ContentSwap>
      {options.status === "ready" && (
        <NewLead
          onCreated={(row) => {
            options.reload();
            router.push(leadHref(row.id));
          }}
          onOpenChange={setCreating}
          open={creating}
          options={options.data}
        />
      )}
    </div>
  );
}
