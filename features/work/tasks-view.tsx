"use client";

import { useRouter } from "next/navigation";
import * as React from "react";
import { type BoardTask, type TaskBoardHandle, type TaskComment, TaskBoard, type TaskPatch, type TaskRecord } from "@/components/screens/task-board";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { setParam, useSave } from "@/lib/use-saver";
import { focusScreen } from "./focus-screen";
import { workService } from "./service";
import type { TasksData } from "./types";

const load = () => workService.tasks();

/**
 * The team's tasks on the library's Task Board: every change, comment,
 * delete and undo is stored as it happens, the layout, grouping and
 * scope are kept for the next visit, and the open task lives in
 * `?task=`. A record chip opens that record in its own module.
 */
export function TasksView({ openId, newAsked, onNewTaken }: { openId: string | null; newAsked: boolean; onNewTaken: () => void }) {
  const resource = useResource(load);
  return <ScreenState resource={resource}>{(data) => <Board data={data} newAsked={newAsked} onNewTaken={onNewTaken} openId={openId} reload={resource.reload} />}</ScreenState>;
}

function Board({ data, openId, newAsked, onNewTaken, reload }: { data: TasksData; openId: string | null; newAsked: boolean; onNewTaken: () => void; reload: () => void }) {
  const router = useRouter();
  const save = useSave(reload);
  const box = React.useRef<HTMLDivElement>(null);
  // Read once: the board owns what is open from here on, and says so through onOpenTask.
  const [initialTask] = React.useState(() => (data.tasks.some((t) => t.id === openId) ? (openId as string) : undefined));

  const board = React.useRef<TaskBoardHandle>(null);

  // The board's keys answer from the moment it shows; a "new task" from N or ⌘K lands in its quick add.
  React.useEffect(() => {
    if (document.activeElement === document.body) focusScreen(box.current);
  }, []);
  React.useEffect(() => {
    if (!newAsked) return;
    onNewTaken();
    board.current?.newTask();
  }, [newAsked, onNewTaken]);

  const openRecord = (record: TaskRecord) => {
    workService.hrefOf(record).then((href) => router.push(href));
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col" ref={box}>
      <TaskBoard
        className="min-h-0 flex-1 rounded-none border-0"
        initialGroup={data.prefs.group}
        initialLayout={data.prefs.layout}
        initialScope={data.prefs.scope}
        initialTaskId={initialTask}
        onComment={save((id: string, comment: TaskComment) => workService.commentTask(id, comment))}
        onCreate={save((task: BoardTask) => workService.createTask(task))}
        onDelete={save((id: string) => workService.deleteTask(id))}
        onGroupChange={(group) => workService.setTaskPrefs({ group })}
        onLayoutChange={(layout) => workService.setTaskPrefs({ layout })}
        onOpenRecord={openRecord}
        onOpenTask={(id) => setParam("task", id)}
        onRestore={save((task: BoardTask) => workService.restoreTask(task))}
        onScopeChange={(scope) => workService.setTaskPrefs({ scope })}
        onUpdate={save((id: string, patch: TaskPatch) => workService.updateTask(id, patch))}
        records={data.records}
        ref={board}
        staff={data.staff}
        tasks={data.tasks}
        today={data.today}
        you={data.you}
      />
    </div>
  );
}
