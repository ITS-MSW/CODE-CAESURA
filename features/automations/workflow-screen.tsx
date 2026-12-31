"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/base/button";
import { ArrowLeftIcon, ChevronLeftIcon, ChevronRightIcon } from "@/components/base/icons";
import { toast } from "@/components/base/toast";
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from "@/components/base/tooltip";
import { NotFound } from "@/components/blocks/not-found";
import { type FlowRun, type FlowRunFilter, type Workflow, WorkflowReplay } from "@/components/screens/workflow-replay";
import { ScreenState } from "@/features/shell/screen-state";
import { useKeys } from "@/lib/use-keys";
import { useResource } from "@/lib/use-resource";
import { setParam, useSaver } from "@/lib/use-saver";
import { AUTOMATIONS_HREF, workflowHref } from "./links";
import { automationsService } from "./service";
import type { RemovedWorkflow, WorkflowDetail, WorkflowList } from "./types";

/** The longest name a workflow may have, as the New workflow dialog allows. */
const MAX_NAME = 80;

/**
 * One workflow on the library's Workflow Replay. The switch, renamed,
 * moved, added and removed steps, retries, test runs and the run filter
 * are stored; the run replayed lives in `?run=`. New workflow (N) and
 * Duplicate make one and open it; Delete goes back to the list with an
 * undo that brings it back. [ and ] step to the previous or next
 * workflow, Esc goes back to the list.
 */
export function WorkflowScreen({ id }: { id: string }) {
  const load = React.useCallback(() => automationsService.workflow(id), [id]);
  const resource = useResource(load);
  return (
    <ScreenState resource={resource}>
      {(detail) => (detail ? <Replay detail={detail} key={detail.workflow.id} reload={resource.reload} /> : <NoSuchWorkflow id={id} />)}
    </ScreenState>
  );
}

function Replay({ detail, reload }: { detail: WorkflowDetail; reload: () => void }) {
  const router = useRouter();
  const params = useSearchParams();
  // One queue for every change, so a new workflow is stored before its first edit.
  const run = useSaver(reload);
  const w = detail.workflow;
  // The workflow on the canvas: a new one or a copy shows there before its own page opens.
  const shown = React.useRef(w.id);
  const [start] = React.useState(() => {
    const asked = params.get("run");
    return w.runs.some((r) => r.id === asked) ? (asked as string) : undefined;
  });
  // The New workflow dialog: N opens it from anywhere on the page, not only from inside the replay.
  const [creating, setCreating] = React.useState(false);
  const go = (to: { id: string } | undefined) => to && router.push(workflowHref(to.id));
  useKeys({ "[": () => go(detail.prev), "]": () => go(detail.next), escape: () => router.push(AUTOMATIONS_HREF), n: () => setCreating(true) });

  const create = (made: Workflow) => {
    shown.current = made.id;
    // A copy's name can run past what a name may hold.
    const name = made.name.length > MAX_NAME ? `${made.name.slice(0, MAX_NAME - 1).trimEnd()}…` : made.name;
    run(async () => {
      const row = await automationsService.create({ enabled: made.enabled, id: made.id, location: made.location, name, nodes: made.nodes, owner: made.owner, source: made.source });
      shown.current = row.id;
      router.push(workflowHref(row.id));
    });
  };
  const bringBack = (gone: RemovedWorkflow[], id: string) =>
    automationsService.restore(gone).then(
      () => router.push(workflowHref(id)),
      (error: unknown) => toast.error(error instanceof Error ? error.message : "The workflow didn't come back."),
    );
  // The list opens at once; the deletion is already stored when it reads.
  const deleted = React.useRef<{ id: string; done: Promise<RemovedWorkflow[]> } | null>(null);
  const remove = (id: string) => {
    const done = automationsService.remove([id]);
    deleted.current = { done, id };
    router.push(AUTOMATIONS_HREF);
    done.then(
      (gone) => toast(`Deleted ${gone[0]?.workflow.name ?? "the workflow"}`, { action: { label: "Undo", onAction: () => bringBack(gone, id) } }),
      (error: unknown) => toast.error(error instanceof Error ? error.message : "The workflow didn't delete."),
    );
  };
  /** The replay's own undo, if it's pressed before the list opens. */
  const restore = () => {
    const last = deleted.current;
    deleted.current = null;
    // A refused deletion already said so.
    last?.done.then((gone) => bringBack(gone, last.id)).catch(() => undefined);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-11 shrink-0 items-center gap-1 border-b bg-background/95 px-3 backdrop-blur">
        <Button render={<Link href={AUTOMATIONS_HREF} />} size="sm" variant="ghost">
          <ArrowLeftIcon className="size-3.5" variant="stroke" /> <span className="max-sm:sr-only">Workflows</span>
        </Button>
        <div className="flex items-center">
          <Step label={detail.prev && `Previous: ${detail.prev.name}`} onClick={() => go(detail.prev)} shortcut="[">
            <ChevronLeftIcon className="size-4" />
          </Step>
          <Step label={detail.next && `Next: ${detail.next.name}`} onClick={() => go(detail.next)} shortcut="]">
            <ChevronRightIcon className="size-4" />
          </Step>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        <WorkflowReplay
          className="h-auto min-h-0 flex-1 rounded-none border-0"
          createOptions={detail.options}
          creating={creating}
          enabled={w.enabled}
          id={w.id}
          initialFilter={w.filter}
          initialRunId={start}
          name={w.name}
          nodes={w.nodes}
          onChange={(next: Workflow) => run(() => automationsService.setSteps(next.id, next.nodes))}
          onCreate={create}
          onCreatingChange={setCreating}
          onDelete={remove}
          onEnabledChange={(enabled: boolean) => run(() => automationsService.setEnabled([shown.current], enabled))}
          onFilterChange={(filter: FlowRunFilter) => run(() => automationsService.setRunFilter(shown.current, filter))}
          onMove={(nodeId: string, at: { x: number; y: number }) => run(() => automationsService.moveStep(shown.current, nodeId, at))}
          onRename={(nodeId: string, title: string) => run(() => automationsService.renameStep(shown.current, nodeId, title))}
          onRestore={restore}
          onRetry={(r: FlowRun) => run(() => automationsService.retryRun(shown.current, r))}
          onSelectRun={(runId: string) => setParam("run", runId)}
          onTestRun={(r: FlowRun) => run(() => automationsService.addTestRun(shown.current, r))}
          runs={w.runs}
        />
      </div>
    </div>
  );
}

function Step({ label, onClick, shortcut, children }: { label?: string; onClick: () => void; shortcut: string; children: React.ReactNode }) {
  if (!label) {
    return (
      <Button aria-hidden disabled size="icon-sm" tabIndex={-1} variant="ghost">
        {children}
      </Button>
    );
  }
  return (
    <Tooltip>
      <TooltipTrigger render={<Button aria-keyshortcuts={shortcut} aria-label={label} onClick={onClick} size="icon-sm" variant="ghost" />}>{children}</TooltipTrigger>
      <TooltipContent>
        <span className="max-w-52 truncate">{label}</span> <TooltipShortcut>{shortcut}</TooltipShortcut>
      </TooltipContent>
    </Tooltip>
  );
}

const loadAll = () => automationsService.workflows();

/** An address with no workflow behind it, measured against the workflows there are. */
function NoSuchWorkflow({ id }: { id: string }) {
  const list = useResource(loadAll);
  return <ScreenState resource={list}>{(data) => <Missing data={data} id={id} />}</ScreenState>;
}

function Missing({ id, data }: { id: string; data: WorkflowList }) {
  return (
    <div className="grid min-h-full place-items-center p-6">
      <NotFound className="w-full max-w-lg" homeHref="/dashboard" pages={[{ path: AUTOMATIONS_HREF, title: "Workflows" }, ...data.rows.map((r) => ({ path: workflowHref(r.id), title: r.name }))]} path={workflowHref(id)} />
    </div>
  );
}
