"use client";

import * as React from "react";
import { ProjectTimeline, type TimelineTask } from "@/components/screens/project-timeline";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { useSaver } from "@/lib/use-saver";
import { focusScreen } from "./focus-screen";
import { useKeptIds } from "./kept-ids";
import { isTimelineTask } from "./links";
import { workService } from "./service";
import type { TimelineData } from "./types";

const load = () => workService.timeline();

/** The box whose screen answers 1 to 3 itself (its zoom), so the view keys skip them while focus is inside. */
export const OWN_ZOOM_KEYS = "[data-zoom-keys]";

/**
 * Fit-outs, openings and upkeep on the library's Project Timeline. Every
 * move, resize, edit, new task, delete and undo is stored as it happens,
 * the zoom and folded projects are kept for the next visit, and
 * `?task=` opens on that task (from ⌘K or the inbox).
 */
export function TimelineView({ openId, newAsked, onNewTaken }: { openId: string | null; newAsked: boolean; onNewTaken: () => void }) {
  const resource = useResource(load);
  return <ScreenState resource={resource}>{(data) => <Timeline data={data} newAsked={newAsked} onNewTaken={onNewTaken} openId={openId} reload={resource.reload} />}</ScreenState>;
}

function Timeline({ data, openId, newAsked, onNewTaken, reload }: { data: TimelineData; openId: string | null; newAsked: boolean; onNewTaken: () => void; reload: () => void }) {
  const save = useSaver(reload);
  const ids = useKeptIds("tl");
  const box = React.useRef<HTMLDivElement>(null);
  const [initialTask] = React.useState(() => (data.tasks.some((t) => t.id === openId) ? openId : null));

  // The timeline's keys answer from the moment it shows; a new task from N or ⌘K opens its panel.
  React.useEffect(() => {
    if (document.activeElement === document.body) focusScreen(box.current);
  }, []);
  React.useEffect(() => {
    if (!newAsked) return;
    onNewTaken();
    box.current?.firstElementChild?.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key: "n" }));
  }, [newAsked, onNewTaken]);

  /** The task under kept ids: its own and the ones it waits on. */
  const kept = (t: TimelineTask): TimelineTask => ({ ...t, id: ids.of(t.id), ...(t.dependsOn && { dependsOn: t.dependsOn.map(ids.of) }) });

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-zoom-keys="" ref={box}>
      <ProjectTimeline
        className="min-h-0 flex-1 rounded-none border-0"
        initialCollapsed={data.prefs.collapsed}
        initialTaskId={initialTask}
        initialZoom={data.prefs.zoom}
        onCollapsedChange={(collapsed) => workService.setTimelinePrefs({ collapsed })}
        onTaskChange={(task) => save(() => workService.changeTimelineTask(kept(task)))}
        onTaskCreate={(task) => {
          // A task the screen just made gets a kept id; undo of a delete brings the old one back.
          if (!isTimelineTask(task.id) && ids.of(task.id) === task.id) ids.keep(task.id);
          save(() => workService.createTimelineTask(kept(task)));
        }}
        onTaskDelete={(id) => save(() => workService.deleteTimelineTask(ids.of(id)))}
        onZoomChange={(zoom) => workService.setTimelinePrefs({ zoom })}
        people={data.people}
        projects={data.projects}
        tasks={data.tasks}
        today={data.today}
      />
    </div>
  );
}
