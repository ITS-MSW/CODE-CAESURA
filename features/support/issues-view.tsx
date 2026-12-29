"use client";

import * as React from "react";
import { type Issue, type IssueComment, type IssueFilters, type IssueGroupBy, type IssuePatch, IssueTracker } from "@/components/screens/issue-tracker";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { useSave } from "@/lib/use-saver";
import { focusIn } from "./screen-keys";
import { supportService } from "./service";
import type { IssuesData } from "./types";

const load = () => supportService.issues();
/** How long the filters rest before they're kept, so typing a search saves once. */
const KEEP_AFTER_MS = 500;

/**
 * Building issues on the library's Issue Tracker. Every add, change,
 * comment, delete and undo is stored; grouping and filters are kept for
 * the next visit, and the open issue lives in `?issue=`.
 */
export function IssuesView({ openId, onOpen, newAsked, onNewTaken }: { openId: string | null; onOpen: (id: string | null) => void; newAsked: boolean; onNewTaken: () => void }) {
  const resource = useResource(load);
  return <ScreenState resource={resource}>{(data) => <Tracker data={data} newAsked={newAsked} onNewTaken={onNewTaken} onOpen={onOpen} openId={openId} reload={resource.reload} />}</ScreenState>;
}

function Tracker({ data, openId, onOpen, newAsked, onNewTaken, reload }: { data: IssuesData; openId: string | null; onOpen: (id: string | null) => void; newAsked: boolean; onNewTaken: () => void; reload: () => void }) {
  const save = useSave(reload);
  const box = React.useRef<HTMLDivElement>(null);
  const [initialIssue] = React.useState(() => (data.issues.some((i) => i.id === openId) ? (openId as string) : undefined));
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  React.useEffect(() => () => clearTimeout(timer.current), []);

  // The new-issue row, opened by C inside the tracker or by the module's New from anywhere.
  const [creating, setCreating] = React.useState(false);
  const [seenNew, setSeenNew] = React.useState(false);
  if (newAsked !== seenNew) {
    setSeenNew(newAsked);
    if (newAsked) setCreating(true);
  }

  React.useEffect(() => focusIn(box.current), []);
  React.useEffect(() => {
    if (newAsked) onNewTaken();
  }, [newAsked, onNewTaken]);

  const keepFilters = (filters: IssueFilters) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void supportService.setIssuePrefs({ filters }), KEEP_AFTER_MS);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col" ref={box}>
      <IssueTracker
        className="h-auto min-h-0 flex-1 rounded-none border-0"
        creating={creating}
        initialFilters={data.prefs.filters}
        initialGroupBy={data.prefs.groupBy}
        initialIssueId={initialIssue}
        issues={data.issues}
        me={data.me}
        onCreatingChange={setCreating}
        onComment={save((id: string, comment: IssueComment) => supportService.commentIssue(id, comment))}
        onCreate={save((issue: Issue) => supportService.createIssue(issue))}
        onDelete={save((ids: string[]) => supportService.deleteIssues(ids))}
        onFiltersChange={keepFilters}
        onGroupByChange={(groupBy: IssueGroupBy) => supportService.setIssuePrefs({ groupBy })}
        onOpenChange={onOpen}
        onUndo={save((restored: Issue[], removed: string[]) => supportService.undoIssues(restored, removed))}
        onUpdate={save((ids: string[], patch: IssuePatch) => supportService.updateIssues(ids, patch))}
        people={data.people}
        prefix={data.prefix}
        project={data.project}
      />
    </div>
  );
}
