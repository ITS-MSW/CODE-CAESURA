"use client";

import { useRouter } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/base/button";
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/base/empty";
import { GradientAvatar } from "@/components/base/gradient-avatar";
import { CircleCheckIcon, CircleDashedIcon, EyeIcon, FileTextIcon, MessageSquareIcon, PlusIcon, Trash2Icon } from "@/components/base/icons";
import { StatusPill, type StatusTone } from "@/components/base/status-pill";
import { toast } from "@/components/base/toast";
import { type DataViewBulkAction, type DataViewColumn, DataView, DataViewHighlight, type DataViewState } from "@/components/blocks/data-view";
import { MediaLibrary } from "@/components/screens/media-library";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { useSaver } from "@/lib/use-saver";
import { docHref } from "./links";
import { workService } from "./service";
import type { DocRow, DocsData, DocStatus, WorkDoc } from "./types";

const STATUSES: DocStatus[] = ["Draft", "In review", "Published"];
const TONE: Record<DocStatus, StatusTone> = { Draft: "gray", "In review": "amber", Published: "green" };
/** How long the list rests before its view is kept, so a run of filter clicks saves once. */
const KEEP_AFTER_MS = 500;
const day = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
type DocPatch = Partial<Pick<WorkDoc, "status" | "location" | "owner">>;

const loadDocs = () => workService.docs();
const loadFiles = () => workService.files();

/** Written documents in a table, or the location's files in the media library (`?show=files`). */
export function DocumentsView({ files, onNew }: { files: boolean; onNew: () => void }) {
  return files ? <FilesView /> : <DocsView onNew={onNew} />;
}

function FilesView() {
  const resource = useResource(loadFiles);
  return <ScreenState resource={resource}>{(data) => <MediaLibrary {...data} className="h-auto min-h-0 flex-1 rounded-none border-0" />}</ScreenState>;
}

function DocsView({ onNew }: { onNew: () => void }) {
  const resource = useResource(loadDocs);
  return <ScreenState resource={resource}>{(data) => <DocsTable data={data} onNew={onNew} reload={resource.reload} />}</ScreenState>;
}

function columns(locations: string[], staff: string[]): DataViewColumn<DocRow>[] {
  return [
    {
      id: "title",
      label: "Document",
      render: (d, { query }) => (
        <span className="flex min-w-0 items-center gap-2">
          <FileTextIcon className="size-4 shrink-0 text-muted-foreground" />
          <span className="truncate">
            <DataViewHighlight query={query} text={d.title} />
          </span>
        </span>
      ),
      value: (d) => d.title,
      width: 240,
    },
    {
      filter: "select",
      group: true,
      id: "status",
      label: "Status",
      options: STATUSES,
      render: (d) => <StatusPill tone={TONE[d.status]}>{d.status}</StatusPill>,
      renderValue: (v) => (STATUSES.includes(v as DocStatus) ? <StatusPill tone={TONE[v as DocStatus]}>{v}</StatusPill> : v),
      sort: (a, b) => STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status),
      value: (d) => d.status,
    },
    { filter: "select", group: true, id: "location", label: "Location", options: locations, value: (d) => d.location },
    { filter: "select", group: true, id: "folder", label: "Folder", value: (d) => d.folder },
    {
      filter: "select",
      group: true,
      id: "owner",
      label: "Owner",
      options: staff,
      render: (d) => (
        <span className="flex min-w-0 items-center gap-2">
          <GradientAvatar className="shrink-0" name={d.owner} size="xs" />
          <span className="truncate">{d.owner}</span>
        </span>
      ),
      renderValue: (v) => (
        <span className="flex items-center gap-2">
          <GradientAvatar name={v} size="xs" />
          {v}
        </span>
      ),
      value: (d) => d.owner,
    },
    {
      filter: "range",
      id: "edited",
      label: "Edited",
      render: (d) => <span className="text-muted-foreground tabular-nums">{day(d.edited)}</span>,
      type: "date",
      value: (d) => d.edited,
    },
    {
      id: "comments",
      label: "Comments",
      render: (d) =>
        d.comments ? (
          <span className="inline-flex items-center gap-1 text-muted-foreground tabular-nums">
            <MessageSquareIcon className="size-3.5" /> {d.comments}
          </span>
        ) : null,
      type: "number",
      value: (d) => d.comments,
    },
    { hidden: true, id: "words", label: "Words", type: "number", value: (d) => d.words },
    { filter: "select", hidden: true, id: "tags", label: "Tags", value: (d) => d.tags },
    { hidden: true, id: "editedBy", label: "Edited by", value: (d) => d.editedBy },
  ];
}

/**
 * The team's written documents (house rules, guides, checklists) in the
 * library's Data View: filter, group, lay out by status on a board, and
 * change status or delete in bulk with undo. Enter opens one in the doc
 * editor at /work/docs/<id>. The list's view is kept on the device.
 */
function DocsTable({ data, reload, onNew }: { data: DocsData; reload: () => void; onNew: () => void }) {
  const router = useRouter();
  const save = useSaver(reload);
  const [rows, setRows] = React.useState(data.rows);
  const cols = React.useMemo(() => columns(data.locations, data.staff), [data.locations, data.staff]);

  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const keep = (state: DataViewState) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => save(() => workService.rememberDocs(state)), KEEP_AFTER_MS);
  };
  React.useEffect(() => () => clearTimeout(timer.current), []);

  const patchLocal = (changes: { id: string; patch: DocPatch }[]) => {
    const by = new Map(changes.map((c) => [c.id, c.patch]));
    setRows((all) => all.map((r) => (by.has(r.id) ? { ...r, ...by.get(r.id) } : r)));
  };
  /** Sets fields on the picked rows that need them, and hands back the undo. */
  const change = (ids: string[], patch: DocPatch) => {
    const picked = rows.filter((r) => ids.includes(r.id) && Object.entries(patch).some(([k, v]) => r[k as keyof DocPatch] !== v));
    if (!picked.length) return undefined;
    const after = picked.map((r) => ({ id: r.id, patch }));
    const back = picked.map((r) => ({ id: r.id, patch: Object.fromEntries(Object.keys(patch).map((k) => [k, r[k as keyof DocPatch]])) as DocPatch }));
    patchLocal(after);
    save(() => workService.changeDocs(after));
    return () => {
      patchLocal(back);
      save(() => workService.changeDocs(back));
    };
  };
  const remove = (ids: string[]) => {
    const gone = rows.filter((r) => ids.includes(r.id));
    setRows((all) => all.filter((r) => !ids.includes(r.id)));
    save(() => workService.deleteDocs(ids));
    return () => {
      setRows((all) => [...all, ...gone].toSorted((a, b) => b.edited.localeCompare(a.edited)));
      save(() => workService.restoreDocs(ids));
    };
  };

  const bulk: DataViewBulkAction[] = [
    { icon: <CircleCheckIcon className="size-3.5" />, id: "publish", label: "Publish", run: (ids) => change(ids, { status: "Published" }) },
    { icon: <EyeIcon className="size-3.5" />, id: "review", label: "To review", run: (ids) => change(ids, { status: "In review" }) },
    { icon: <CircleDashedIcon className="size-3.5" />, id: "draft", label: "To draft", run: (ids) => change(ids, { status: "Draft" }) },
    { icon: <Trash2Icon className="size-3.5" />, id: "delete", label: "Delete", run: remove, tone: "destructive" },
  ];

  /** A card moved to another lane: status, location or owner. */
  const move = async (id: string, column: string, value: string) => {
    const patch: DocPatch | null =
      column === "status" && STATUSES.includes(value as DocStatus)
        ? { status: value as DocStatus }
        : column === "location" && data.locations.includes(value)
          ? { location: value }
          : column === "owner" && data.staff.includes(value)
            ? { owner: value }
            : null;
    try {
      if (!patch) throw new Error("Documents move between statuses, locations and owners.");
      await workService.changeDocs([{ id, patch }]);
      patchLocal([{ id, patch }]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't move it.");
      throw error;
    }
  };

  return (
    <DataView
      bulkActions={bulk}
      card={["location", "owner", "edited"]}
      className="min-h-0 flex-1 rounded-none border-0"
      columns={cols}
      defaultGroup="status"
      defaultSort={[{ dir: "desc", id: "edited" }]}
      empty={
        <Empty className="h-full">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FileTextIcon />
            </EmptyMedia>
            <EmptyTitle>No documents</EmptyTitle>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={onNew} size="sm" variant="outline">
              <PlusIcon className="size-3.5" /> New document
            </Button>
          </EmptyContent>
        </Empty>
      }
      exportName="documents"
      getId={(r) => r.id}
      initialState={data.state ?? undefined}
      list={{ meta: ["status", "edited"], secondary: ["location", "folder", "owner"] }}
      noun={{ one: "document", other: "documents" }}
      onMove={move}
      onOpen={(row) => router.push(docHref(row.id))}
      onStateChange={keep}
      quickFilter="status"
      rows={rows}
    />
  );
}
