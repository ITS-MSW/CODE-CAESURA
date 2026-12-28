"use client";

import { useRouter } from "next/navigation";
import * as React from "react";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/base/empty";
import { GradientAvatar } from "@/components/base/gradient-avatar";
import { CirclePauseIcon, PlayIcon, WorkflowIcon } from "@/components/base/icons";
import { StatusPill } from "@/components/base/status-pill";
import { toast } from "@/components/base/toast";
import { type DataViewBulkAction, type DataViewColumn, DataView, DataViewHighlight, type DataViewState } from "@/components/blocks/data-view";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { useSaver } from "@/lib/use-saver";
import { workflowHref } from "./links";
import { automationsService } from "./service";
import type { WorkflowList, WorkflowRow } from "./types";

const STATUSES = ["On", "Off"] as const;
/** How long the list rests before its view is kept, so a run of filter clicks saves once. */
const KEEP_AFTER_MS = 500;
const day = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const status = (v: string) => <StatusPill tone={v === "On" ? "green" : "gray"}>{v}</StatusPill>;
const count = (n: number, tone?: string) => (n ? <span className={tone ? `${tone} tabular-nums` : "tabular-nums"}>{n}</span> : <span className="text-muted-foreground/60">0</span>);

const load = () => automationsService.workflows();

/** Every workflow in the library's Data View; Enter opens its replay. */
export function WorkflowsView() {
  const resource = useResource(load);
  return <ScreenState resource={resource}>{(data) => <Workflows data={data} reload={resource.reload} />}</ScreenState>;
}

function columns(data: WorkflowList): DataViewColumn<WorkflowRow>[] {
  return [
    {
      id: "name",
      label: "Workflow",
      render: (w, { query }) => (
        <span className="flex min-w-0 items-center gap-2">
          <WorkflowIcon className={w.status === "On" ? "size-4 shrink-0 text-primary" : "size-4 shrink-0 text-muted-foreground"} />
          <span className="truncate">
            <DataViewHighlight query={query} text={w.name} />
          </span>
        </span>
      ),
      value: (w) => w.name,
      width: 260,
    },
    { filter: "select", group: true, id: "status", label: "Status", options: STATUSES, render: (w) => status(w.status), renderValue: status, value: (w) => w.status },
    { filter: "select", group: true, id: "source", label: "Trigger", options: data.sources, value: (w) => w.source },
    { filter: "select", group: true, id: "location", label: "Location", options: data.locations, value: (w) => w.location },
    {
      filter: "select",
      group: true,
      id: "owner",
      label: "Owner",
      options: data.staff,
      render: (w) => (
        <span className="flex min-w-0 items-center gap-2">
          <GradientAvatar className="shrink-0" name={w.owner} size="xs" />
          <span className="truncate">{w.owner}</span>
        </span>
      ),
      renderValue: (v) => (
        <span className="flex items-center gap-2">
          <GradientAvatar name={v} size="xs" />
          {v}
        </span>
      ),
      value: (w) => w.owner,
    },
    { align: "end", filter: "range", id: "runs", label: "Runs", render: (w) => count(w.runs), type: "number", value: (w) => w.runs },
    { align: "end", filter: "range", id: "failed", label: "Failed", render: (w) => count(w.failed, "text-destructive"), type: "number", value: (w) => w.failed },
    { align: "end", id: "waiting", label: "Waiting", render: (w) => count(w.waiting, "text-warning-foreground"), type: "number", value: (w) => w.waiting },
    { filter: "range", id: "lastRun", label: "Last run", render: (w) => <span className="text-muted-foreground tabular-nums">{w.lastRun ? day(w.lastRun) : "Never"}</span>, type: "date", value: (w) => w.lastRun },
    { align: "end", hidden: true, id: "steps", label: "Steps", type: "number", value: (w) => w.steps },
    { filter: "range", hidden: true, id: "updated", label: "Changed", render: (w) => <span className="text-muted-foreground tabular-nums">{day(w.updated)}</span>, type: "date", value: (w) => w.updated },
  ];
}

/**
 * Workflows as a table, list or board: filter, group, switch many on or
 * off with undo, or drag a card between On and Off. Enter opens one in
 * the replay at /automations/<id>. The list's view is kept on the device.
 */
function Workflows({ data, reload }: { data: WorkflowList; reload: () => void }) {
  const router = useRouter();
  const save = useSaver(reload);
  const [rows, setRows] = React.useState(data.rows);
  const cols = React.useMemo(() => columns(data), [data]);

  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const keep = (state: DataViewState) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => save(() => automationsService.rememberWorkflows(state)), KEEP_AFTER_MS);
  };
  React.useEffect(() => () => clearTimeout(timer.current), []);

  const mark = (ids: string[], on: boolean) => setRows((all) => all.map((r) => (ids.includes(r.id) ? { ...r, status: on ? "On" : "Off" } : r)));
  /** Switches the picked workflows that need it, and hands back the undo. */
  const toggle = (ids: string[], on: boolean) => {
    const picked = rows.filter((r) => ids.includes(r.id) && (r.status === "On") !== on).map((r) => r.id);
    if (!picked.length) return undefined;
    mark(picked, on);
    save(() => automationsService.setEnabled(picked, on));
    return () => {
      mark(picked, !on);
      save(() => automationsService.setEnabled(picked, !on));
    };
  };
  const bulk: DataViewBulkAction[] = [
    { icon: <PlayIcon className="size-3.5" />, id: "on", label: "Turn on", run: (ids) => toggle(ids, true) },
    { icon: <CirclePauseIcon className="size-3.5" />, id: "off", label: "Turn off", run: (ids) => toggle(ids, false) },
  ];
  const move = async (id: string, column: string, value: string) => {
    try {
      if (column !== "status" || !STATUSES.includes(value as "On")) throw new Error("Workflows move between On and Off.");
      await automationsService.setEnabled([id], value === "On");
      mark([id], value === "On");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't move it.");
      throw error;
    }
  };

  return (
    <DataView
      bulkActions={bulk}
      card={["source", "location", "runs", "lastRun"]}
      className="min-h-0 flex-1 rounded-none border-0"
      columns={cols}
      defaultGroup="status"
      defaultSort={[{ dir: "desc", id: "lastRun" }]}
      empty={
        <Empty className="h-full">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <WorkflowIcon />
            </EmptyMedia>
            <EmptyTitle>No workflows</EmptyTitle>
          </EmptyHeader>
        </Empty>
      }
      exportName="workflows"
      getId={(r) => r.id}
      initialState={data.state ?? undefined}
      list={{ meta: ["status", "lastRun"], secondary: ["source", "location", "owner"] }}
      noun={{ one: "workflow", other: "workflows" }}
      onMove={move}
      onOpen={(row) => router.push(workflowHref(row.id))}
      onStateChange={keep}
      quickFilter="status"
      rows={rows}
    />
  );
}
