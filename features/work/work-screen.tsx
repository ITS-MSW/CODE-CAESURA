"use client";

import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/base/button";
import { ContentSwap } from "@/components/base/content-swap";
import { PlusIcon } from "@/components/base/icons";
import { Kbd } from "@/components/base/kbd";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control";
import { toast } from "@/components/base/toast";
import { useKeys } from "@/lib/use-keys";
import { setParam } from "@/lib/use-saver";
import { BoardsView } from "./boards-view";
import { DocumentsView } from "./documents-view";
import { docHref, isTimelineTask } from "./links";
import { MeetingsView } from "./meetings-view";
import { NewMeetingFlow } from "./new-meeting";
import { NotesView } from "./notes-view";
import { workService } from "./service";
import { TasksView } from "./tasks-view";
import { OWN_ZOOM_KEYS, TimelineView } from "./timeline-view";
import type { Meeting } from "./types";
import { PageBar } from "@/features/shell/page-actions";

const VIEWS = [
  { id: "tasks", key: "1", label: "Tasks", noun: "task" },
  { id: "notes", key: "2", label: "Notes", noun: "note" },
  { id: "meetings", key: "3", label: "Meetings", noun: "meeting" },
  { id: "docs", key: "4", label: "Documents", noun: "document" },
  { id: "timeline", key: "5", label: "Timeline", noun: "task" },
  { id: "boards", key: "6", label: "Boards", noun: "board" },
] as const;
type View = (typeof VIEWS)[number]["id"];

const DEFAULT_VIEW: View = "tasks";
const isView = (value: string | null): value is View => VIEWS.some((v) => v.id === value);
/** What each view keeps in the address so a reload lands on it. */
const OPEN = { boards: "board", docs: "show", meetings: "week", notes: "note", tasks: "task", timeline: "task" } as const;
/** A link that names a task or a note but no view opens the view it lives in. */
const viewOf = (params: URLSearchParams): View => {
  const asked = params.get("view");
  if (isView(asked)) return asked;
  if (isTimelineTask(params.get("task") ?? "")) return "timeline";
  return (Object.entries(OPEN) as [View, string][]).find(([, name]) => params.has(name))?.[0] ?? DEFAULT_VIEW;
};
const isMonday = (value: string | null) => !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T12:00:00Z`).getUTCDay() === 1;

const showFiles = (on: boolean) => setParam("show", on ? "files" : null);

/** A letter typed inside an open menu or list picks from it, not from work. */
const unlessPicking = (run: () => void) => () => {
  if (!document.activeElement?.closest("[role=menu], [role=listbox]")) run();
};
/** Inside the timeline, 1 to 3 zoom it instead of switching views. */
const zoomKey = (key: string) => ["1", "2", "3"].includes(key) && !!document.activeElement?.closest(OWN_ZOOM_KEYS);

/**
 * The team's own work, one view at a time: tasks, notes, the week's
 * meetings, the documents and files the locations run on, and the
 * building work on a timeline and the team's boards. The view lives in `?view=`; 1 to 6 switch
 * (inside the timeline 1 to 3 zoom it), N adds a task, note, meeting or
 * document (opened in the editor), and `?new=1` does the same once (from
 * ⌘K or another module). `?about=client:c01` starts a meeting about that record.
 */
export function WorkScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const view = viewOf(params);
  const files = view === "docs" && params.get("show") === "files";
  // The week shown lives only in the address: empty is this week.
  const asked = params.get("week");
  const week = isMonday(asked) ? (asked as string) : "";
  const [slot, setSlot] = React.useState<HTMLDivElement | null>(null);
  const [meeting, setMeeting] = React.useState(false);
  const [version, setVersion] = React.useState(0);
  // An ask for a new task or note, waiting for its view to load and take it.
  const [newAsked, setNewAsked] = React.useState(false);
  const takeNew = React.useCallback(() => setNewAsked(false), []);
  // A new document is made, then opened; one at a time.
  const [making, setMaking] = React.useState(false);
  const newDoc = React.useCallback(() => {
    setMaking(true);
    workService.createDoc().then(
      (id) => router.push(docHref(id)),
      (error: unknown) => {
        toast.error(error instanceof Error ? error.message : "Couldn't start a document.");
        setMaking(false);
      },
    );
  }, [router]);

  // `?new=1` asks once, then leaves the address.
  const wantsNew = params.get("new") === "1";
  const [followed, setFollowed] = React.useState(false);
  if (wantsNew !== followed) {
    setFollowed(wantsNew);
    if (wantsNew) {
      if (view === "meetings") setMeeting(true);
      else if (view !== "docs") setNewAsked(true);
    }
  }
  React.useEffect(() => {
    if (!wantsNew) return;
    setParam("new", null);
    if (view !== "docs") return;
    // Next tick, so an effect run twice in development still makes one document.
    const id = setTimeout(newDoc);
    return () => clearTimeout(id);
  }, [wantsNew, view, newDoc]);
  // `?about=` names what a new meeting is about, and opens it.
  const about = view === "meetings" ? params.get("about") : null;
  const [followedAbout, setFollowedAbout] = React.useState<string | null>(null);
  if (about !== followedAbout) {
    setFollowedAbout(about);
    if (about) setMeeting(true);
  }

  // The native history API keeps useSearchParams in sync without a round trip.
  // A record open in one view means nothing in another, so switching drops it.
  const show = React.useCallback((next: View) => {
    const url = new URL(window.location.href);
    if (next === DEFAULT_VIEW) url.searchParams.delete("view");
    else url.searchParams.set("view", next);
    for (const name of [...Object.values(OPEN), "about"]) url.searchParams.delete(name);
    window.history.replaceState(null, "", url);
  }, []);
  const selectTask = React.useCallback((id: string | null) => setParam(OPEN.timeline, id), []);
  const openBoard = React.useCallback((id: string) => setParam(OPEN.boards, id), []);
  const toWeek = React.useCallback((monday: string) => setParam("week", monday || null), []);
  const create = () => {
    if (view === "meetings") setMeeting(true);
    else if (view === "docs") {
      if (!files && !making) newDoc();
    }
    // On the boards N picks the note tool, so a new board comes from their own button or ⌘K.
    else if (view !== "boards") setNewAsked(true);
  };

  const closeMeeting = React.useCallback((open: boolean) => {
    if (open) return;
    setMeeting(false);
    setParam("about", null);
  }, []);
  const created = (m: Meeting) => {
    const d = new Date(`${m.date}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    toWeek(d.toISOString().slice(0, 10));
    setVersion((v) => v + 1);
  };

  useKeys(
    {
      ...Object.fromEntries(VIEWS.map((v) => [v.key, unlessPicking(() => v.id !== view && !zoomKey(v.key) && show(v.id))])),
      f: unlessPicking(() => view === "docs" && showFiles(!files)),
      n: unlessPicking(create),
    },
    meeting,
  );

  const current = VIEWS.find((v) => v.id === view);
  const noun = files ? null : current?.noun;
  return (
    <div className="flex h-full flex-col">
      <PageBar
        actions={
          // The hub, the timeline and the boards carry their own New, the one primary action there.
          noun && view !== "notes" && view !== "timeline" && view !== "boards" ? (
            <Button aria-keyshortcuts="N" aria-label={`New ${noun}`} className="shrink-0" disabled={making} onClick={create} size="sm">
              <PlusIcon className="size-3.5" />
              <span className="max-lg:hidden">{`New ${noun}`}</span>
              <Kbd className="max-lg:hidden">N</Kbd>
            </Button>
          ) : null
        }
        nav={
          <>
            <SegmentedControl aria-label="Work view" onValueChange={(v) => isView(v) && show(v)} value={view}>
              {VIEWS.map((v) => (
                <SegmentedControlItem aria-keyshortcuts={v.key} key={v.id} size="sm" value={v.id}>
                  {v.label}
                </SegmentedControlItem>
              ))}
            </SegmentedControl>
            {view === "docs" && (
              <SegmentedControl aria-label="Documents or files" onValueChange={(v) => showFiles(v === "files")} value={files ? "files" : "docs"}>
                <SegmentedControlItem size="sm" value="docs">
                  Docs
                </SegmentedControlItem>
                <SegmentedControlItem aria-keyshortcuts="F" size="sm" value="files">
                  Files
                </SegmentedControlItem>
              </SegmentedControl>
            )}
            {view === "meetings" && <div className="contents" ref={setSlot} />}
          </>
        }
      />
      <ContentSwap className="flex min-h-0 flex-1 flex-col" id={files ? "files" : view}>
        {view === "notes" ? (
          <NotesView newAsked={newAsked} onNewTaken={takeNew} openId={params.get(OPEN.notes)} />
        ) : view === "meetings" ? (
          <MeetingsView monday={week} onNew={() => setMeeting(true)} onWeek={toWeek} slot={slot} version={version} />
        ) : view === "docs" ? (
          <DocumentsView files={files} onNew={newDoc} />
        ) : view === "boards" ? (
          <BoardsView boardId={params.get(OPEN.boards)} newAsked={newAsked} onNewTaken={takeNew} onOpen={openBoard} />
        ) : view === "timeline" ? (
          <TimelineView newAsked={newAsked} onNewTaken={takeNew} onSelect={selectTask} selectedId={params.get(OPEN.timeline)} />
        ) : (
          <TasksView newAsked={newAsked} onNewTaken={takeNew} openId={params.get(OPEN.tasks)} />
        )}
      </ContentSwap>
      <NewMeetingFlow about={about} onCreated={created} onOpenChange={closeMeeting} open={meeting} />
    </div>
  );
}
