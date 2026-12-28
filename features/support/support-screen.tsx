"use client";

import { useSearchParams } from "next/navigation";
import * as React from "react";
import { ContentSwap } from "@/components/base/content-swap";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control";
import { useKeys } from "@/lib/use-keys";
import { setParam } from "@/lib/use-saver";
import { RequestsView } from "./requests-view";

const VIEWS = [
  { id: "requests", key: "1", label: "Requests" },
] as const;
type View = (typeof VIEWS)[number]["id"];

const DEFAULT_VIEW: View = "requests";
const isView = (value: string | null): value is View => VIEWS.some((v) => v.id === value);
/** What each view keeps in the address so a reload lands on it. */
const OPEN = { requests: "request" } as const;
/** Kept beside a view's record, dropped with it. */
const ALSO: string[] = [];
/** A link that names a record but no view opens the view it lives in. */
const viewOf = (params: URLSearchParams): View => {
  const asked = params.get("view");
  if (isView(asked)) return asked;
  return (Object.entries(OPEN) as [View, string][]).find(([, name]) => params.has(name))?.[0] ?? DEFAULT_VIEW;
};

/** A letter typed inside an open menu or list picks from it, not from support. */
const unlessPicking = (run: () => void) => () => {
  if (!document.activeElement?.closest("[role=menu], [role=listbox]")) run();
};

/**
 * Support, one view at a time: member requests, building issues, the
 * team's chat and the help center. The view lives in `?view=`; 1 to 4
 * switch (inside the issue tracker they set priority instead), N adds an
 * issue or an article, and `?new=1` does the same once. A link naming a
 * record the screen didn't open itself, as from ⌘K or the inbox, opens
 * that record fresh.
 */
export function SupportScreen() {
  const params = useSearchParams();
  const view = viewOf(params);
  const asked = params.get(OPEN[view]);
  // What the screen on show reported as open; anything else in the address came from outside.
  const [reported, setReported] = React.useState<string | null>(asked);
  const [seen, setSeen] = React.useState(asked);
  const [round, setRound] = React.useState(0);
  if (asked !== seen) {
    setSeen(asked);
    if (asked !== reported) {
      setReported(asked);
      setRound((r) => r + 1);
    }
  }
  const report = React.useCallback((name: string, value: string | null) => {
    setReported(value);
    setParam(name, value);
  }, []);

  // The native history API keeps useSearchParams in sync without a round trip.
  // A record open in one view means nothing in another, so switching drops it.
  const show = React.useCallback((next: View) => {
    const url = new URL(window.location.href);
    if (next === DEFAULT_VIEW) url.searchParams.delete("view");
    else url.searchParams.set("view", next);
    for (const name of [...Object.values(OPEN), ...ALSO]) url.searchParams.delete(name);
    setReported(null);
    window.history.replaceState(null, "", url);
  }, []);

  useKeys(Object.fromEntries(VIEWS.map((v) => [v.key, unlessPicking(() => v.id !== view && show(v.id))])));

  const onRequest = React.useCallback((id: string) => report("request", id), [report]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b px-3 py-2">
        <div className="scrollbar-none -my-1 flex min-w-0 items-center gap-2 overflow-x-auto overflow-y-hidden py-1">
          <SegmentedControl aria-label="Support view" onValueChange={(v) => isView(v) && show(v)} value={view}>
            {VIEWS.map((v) => (
              <SegmentedControlItem aria-keyshortcuts={v.key} key={v.id} size="sm" value={v.id}>
                {v.label}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        </div>
      </div>
      <ContentSwap className="flex min-h-0 flex-1 flex-col" id={view}>
        <RequestsView key={round} onOpen={onRequest} openId={asked} />
      </ContentSwap>
    </div>
  );
}
