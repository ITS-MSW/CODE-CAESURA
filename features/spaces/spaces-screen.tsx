"use client";

import { useSearchParams } from "next/navigation";
import * as React from "react";
import { ContentSwap } from "@/components/base/content-swap";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control";
import type { PortalSection } from "@/components/screens/member-portal";
import { useKeys } from "@/lib/use-keys";
import { setParam } from "@/lib/use-saver";
import { FloorView } from "./floor-view";
import { isSection, PortalView } from "./portal-view";

const VIEWS = [
  { id: "floor", key: "1", label: "Floor plan" },
  { id: "portal", key: "2", label: "Member portal" },
] as const;
type View = (typeof VIEWS)[number]["id"];

const DEFAULT_VIEW: View = "floor";
const isView = (value: string | null): value is View => VIEWS.some((v) => v.id === value);
/** What the portal keeps in the address, dropped on the way to the plan. */
const PORTAL_PARAMS = ["company", "section"];

/** A digit typed inside a menu, a list or the floor plan (1 to 3 colour it) is theirs, not a view switch. */
const unlessPicking = (run: () => void) => () => {
  if (!document.activeElement?.closest("[role=menu], [role=listbox], [data-own-digits]")) run();
};

/**
 * Spaces, one view at a time: who sits where on the floor plan, and the
 * member portal as a client company sees it. The view lives in
 * `?view=`; 1 and 2 switch, except inside the plan, where 1 to 3 pick
 * its colouring (and inside the portal, where 1 to 5 pick a section).
 */
export function SpacesScreen() {
  const params = useSearchParams();
  const asked = params.get("view");
  const view: View = isView(asked) ? asked : params.has("company") ? "portal" : DEFAULT_VIEW;
  const [slot, setSlot] = React.useState<HTMLDivElement | null>(null);

  const show = React.useCallback((next: View) => {
    const url = new URL(window.location.href);
    if (next === DEFAULT_VIEW) url.searchParams.delete("view");
    else url.searchParams.set("view", next);
    for (const name of PORTAL_PARAMS) url.searchParams.delete(name);
    window.history.replaceState(null, "", url);
  }, []);
  useKeys(Object.fromEntries(VIEWS.map((v) => [v.key, unlessPicking(() => v.id !== view && show(v.id))])));

  const onCompany = React.useCallback((id: string) => {
    setParam("section", null);
    setParam("company", id);
  }, []);
  const onSection = React.useCallback((section: PortalSection) => setParam("section", section === "home" ? null : section), []);
  const section = params.get("section");

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b px-3 py-2">
        <div className="scrollbar-none -my-1 flex min-w-0 items-center gap-2 overflow-x-auto overflow-y-hidden py-1">
          <SegmentedControl aria-label="Spaces view" onValueChange={(v) => isView(v) && show(v)} value={view}>
            {VIEWS.map((v) => (
              <SegmentedControlItem aria-keyshortcuts={v.key} key={v.id} size="sm" value={v.id}>
                {v.label}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        </div>
        {view === "portal" && <div className="ml-auto flex min-w-0 items-center" ref={setSlot} />}
      </div>
      <ContentSwap className="flex min-h-0 flex-1 flex-col" id={view}>
        {view === "portal" ? (
          <div className="flex min-h-0 flex-1 flex-col" data-own-digits>
            <PortalView companyId={params.get("company")} onCompany={onCompany} onSection={onSection} section={isSection(section) ? section : "home"} slot={slot} />
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col" data-own-digits>
            <FloorView />
          </div>
        )}
      </ContentSwap>
    </div>
  );
}
