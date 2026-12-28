"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/base/button";
import { ArrowLeftIcon, ChevronLeftIcon, ChevronRightIcon } from "@/components/base/icons";
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from "@/components/base/tooltip";
import { NotFound } from "@/components/blocks/not-found";
import { type FlowRun, type FlowRunFilter, WorkflowReplay } from "@/components/screens/workflow-replay";
import { ScreenState } from "@/features/shell/screen-state";
import { useKeys } from "@/lib/use-keys";
import { useResource } from "@/lib/use-resource";
import { setParam, useSave } from "@/lib/use-saver";
import { AUTOMATIONS_HREF, workflowHref } from "./links";
import { automationsService } from "./service";
import type { WorkflowDetail, WorkflowList } from "./types";

/**
 * One workflow on the library's Workflow Replay. The switch, renamed and
 * moved steps, retries, test runs and the run filter are stored; the run
 * replayed lives in `?run=`. [ and ] step to the previous or next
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
  const save = useSave(reload);
  const w = detail.workflow;
  const [start] = React.useState(() => {
    const asked = params.get("run");
    return w.runs.some((r) => r.id === asked) ? (asked as string) : undefined;
  });
  const go = (to: { id: string } | undefined) => to && router.push(workflowHref(to.id));
  useKeys({ "[": () => go(detail.prev), "]": () => go(detail.next), escape: () => router.push(AUTOMATIONS_HREF) });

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
      <WorkflowReplay
        className="h-auto min-h-0 flex-1 rounded-none border-0"
        enabled={w.enabled}
        initialFilter={w.filter}
        initialRunId={start}
        name={w.name}
        nodes={w.nodes}
        onEnabledChange={save((enabled: boolean) => automationsService.setEnabled([w.id], enabled))}
        onFilterChange={(filter: FlowRunFilter) => automationsService.setRunFilter(w.id, filter)}
        onMove={save((nodeId: string, at: { x: number; y: number }) => automationsService.moveStep(w.id, nodeId, at))}
        onRename={save((nodeId: string, title: string) => automationsService.renameStep(w.id, nodeId, title))}
        onRetry={save((run: FlowRun) => automationsService.retryRun(w.id, run))}
        onSelectRun={(runId: string) => setParam("run", runId)}
        onTestRun={save((run: FlowRun) => automationsService.addTestRun(w.id, run))}
        runs={w.runs}
      />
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
