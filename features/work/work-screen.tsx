"use client";

import { useSearchParams } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/base/button";
import { ContentSwap } from "@/components/base/content-swap";
import { PlusIcon } from "@/components/base/icons";
import { Kbd } from "@/components/base/kbd";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control";
import { useKeys } from "@/lib/use-keys";
import { setParam } from "@/lib/use-saver";
import { NotesView } from "./notes-view";
import { TasksView } from "./tasks-view";

const VIEWS = [
  { id: "tasks", key: "1", label: "Tasks", noun: "task" },
  { id: "notes", key: "2", label: "Notes", noun: "note" },
] as const;
type View = (typeof VIEWS)[number]["id"];

const DEFAULT_VIEW: View = "tasks";
const isView = (value: string | null): value is View => VIEWS.some((v) => v.id === value);
/** What each view keeps in the address so a reload lands on it. */
const OPEN = { notes: "note", tasks: "task" } as const;
/** A link that names a task or a note but no view opens the view it lives in. */
const viewOf = (params: URLSearchParams): View => {
  const asked = params.get("view");
  if (isView(asked)) return asked;
  return (Object.entries(OPEN) as [View, string][]).find(([, name]) => params.has(name))?.[0] ?? DEFAULT_VIEW;
};

/** A letter typed inside an open menu or list picks from it, not from work. */
const unlessPicking = (run: () => void) => () => {
  if (!document.activeElement?.closest("[role=menu], [role=listbox]")) run();
};

/**
 * The team's own work, one view at a time: tasks and notes. The view
 * lives in `?view=`; 1 and 2 switch, N adds a task or a note, and
 * `?new=1` does the same once (from ⌘K or another module).
 */
export function WorkScreen() {
  const params = useSearchParams();
  const view = viewOf(params);
  // An ask for a new task or note, waiting for its view to load and take it.
  const [newAsked, setNewAsked] = React.useState(false);
  const takeNew = React.useCallback(() => setNewAsked(false), []);

  // `?new=1` asks once, then leaves the address.
  const wantsNew = params.get("new") === "1";
  const [followed, setFollowed] = React.useState(false);
  if (wantsNew !== followed) {
    setFollowed(wantsNew);
    if (wantsNew) setNewAsked(true);
  }
  React.useEffect(() => {
    if (wantsNew) setParam("new", null);
  }, [wantsNew]);

  // The native history API keeps useSearchParams in sync without a round trip.
  // A record open in one view means nothing in another, so switching drops it.
  const show = React.useCallback((next: View) => {
    const url = new URL(window.location.href);
    if (next === DEFAULT_VIEW) url.searchParams.delete("view");
    else url.searchParams.set("view", next);
    for (const name of Object.values(OPEN)) url.searchParams.delete(name);
    window.history.replaceState(null, "", url);
  }, []);
  const create = () => setNewAsked(true);

  useKeys({
    ...Object.fromEntries(VIEWS.map((v) => [v.key, unlessPicking(() => v.id !== view && show(v.id))])),
    n: unlessPicking(create),
  });

  const current = VIEWS.find((v) => v.id === view);
  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b px-3 py-2">
        <div className="scrollbar-none -my-1 flex min-w-0 items-center gap-2 overflow-x-auto overflow-y-hidden py-1">
          <SegmentedControl aria-label="Work view" onValueChange={(v) => isView(v) && show(v)} value={view}>
            {VIEWS.map((v) => (
              <SegmentedControlItem aria-keyshortcuts={v.key} key={v.id} size="sm" value={v.id}>
                {v.label}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        </div>
        {current?.noun && (
          <Button aria-keyshortcuts="N" aria-label={`New ${current.noun}`} className="ml-auto shrink-0" onClick={create} size="sm" variant="outline">
            <PlusIcon className="size-3.5" />
            <span className="max-md:hidden">{`New ${current.noun}`}</span>
            <Kbd className="max-md:hidden">N</Kbd>
          </Button>
        )}
      </div>
      <ContentSwap className="flex min-h-0 flex-1 flex-col" id={view}>
        {view === "notes" ? (
          <NotesView newAsked={newAsked} onNewTaken={takeNew} openId={params.get(OPEN.notes)} />
        ) : (
          <TasksView newAsked={newAsked} onNewTaken={takeNew} openId={params.get(OPEN.tasks)} />
        )}
      </ContentSwap>
    </div>
  );
}
