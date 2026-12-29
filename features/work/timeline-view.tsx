"use client";

import * as React from "react";
import { ProjectTimeline } from "@/components/screens/project-timeline";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { useSaver } from "@/lib/use-saver";
import { focusScreen } from "./focus-screen";
import { TIMELINE_ID } from "./links";
import { workService } from "./service";
import type { TimelineData } from "./types";

const load = () => workService.timeline();
/** A kept id for a task made on the timeline; ⌘K and links tell timeline tasks apart by it. */
const createId = () => `${TIMELINE_ID}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** The box whose screen answers 1 to 3 itself (its zoom), so the view keys skip them while focus is inside. */
export const OWN_ZOOM_KEYS = "[data-zoom-keys]";

interface TimelineViewProps {
  /** The selected task, from `?task=`. */
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  newAsked: boolean;
  onNewTaken: () => void;
}

/**
 * Fit-outs, openings and upkeep on the library's Project Timeline. Every
 * move, resize, edit, new task, delete and undo is stored as it happens,
 * the zoom and folded projects are kept for the next visit, and the
 * selected task lives in `?task=`, so ⌘K and the inbox land on it.
 */
export function TimelineView(props: TimelineViewProps) {
  const resource = useResource(load);
  return <ScreenState resource={resource}>{(data) => <Timeline {...props} data={data} reload={resource.reload} />}</ScreenState>;
}

function Timeline({ data, selectedId, onSelect, newAsked, onNewTaken, reload }: TimelineViewProps & { data: TimelineData; reload: () => void }) {
  const save = useSaver(reload);
  const box = React.useRef<HTMLDivElement>(null);

  // The timeline's keys answer from the moment it shows; a new task from N or ⌘K opens its panel.
  React.useEffect(() => {
    if (document.activeElement === document.body) focusScreen(box.current);
  }, []);
  const [creating, setCreating] = React.useState(false);
  const [seenNew, setSeenNew] = React.useState(false);
  if (newAsked !== seenNew) {
    setSeenNew(newAsked);
    if (newAsked) setCreating(true);
  }
  React.useEffect(() => {
    if (newAsked) onNewTaken();
  }, [newAsked, onNewTaken]);

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-zoom-keys="" ref={box}>
      <ProjectTimeline
        className="min-h-0 flex-1 rounded-none border-0"
        createId={createId}
        creating={creating}
        initialCollapsed={data.prefs.collapsed}
        initialZoom={data.prefs.zoom}
        onCollapsedChange={(collapsed) => workService.setTimelinePrefs({ collapsed })}
        onCreatingChange={setCreating}
        onSelect={onSelect}
        onTaskChange={(task) => save(() => workService.changeTimelineTask(task))}
        onTaskCreate={(task) => save(() => workService.createTimelineTask(task))}
        onTaskDelete={(id) => save(() => workService.deleteTimelineTask(id))}
        onZoomChange={(zoom) => workService.setTimelinePrefs({ zoom })}
        people={data.people}
        projects={data.projects}
        selectedId={selectedId}
        tasks={data.tasks}
        today={data.today}
      />
    </div>
  );
}
