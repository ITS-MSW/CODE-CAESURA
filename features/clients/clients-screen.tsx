"use client";

import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/base/button";
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/base/empty";
import { ArchiveIcon, BuildingIcon, PlusIcon, TagIcon, UndoIcon, UserCogIcon } from "@/components/base/icons";
import { Kbd } from "@/components/base/kbd";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control";
import { toast } from "@/components/base/toast";
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from "@/components/base/tooltip";
import { DATA_VIEW_ALL, DataView, type DataViewBulkAction, type DataViewLayout, type DataViewSavedView, type DataViewState } from "@/components/blocks/data-view";
import { ScreenState } from "@/features/shell/screen-state";
import { useKeys } from "@/lib/use-keys";
import { useResource } from "@/lib/use-resource";
import { setParam, useSave } from "@/lib/use-saver";
import { ClientPeek, clientColumns, healthFrom } from "./client-columns";
import { clientHref } from "./links";
import { NewClient } from "./new-client";
import { type PickRequest, PickDialog } from "./pick-dialog";
import { clientsService } from "./service";
import { CLIENT_STATUSES, type ClientList, type ClientPatch, type ClientRow, type ClientStatus, type ClientWizardOptions } from "./types";
import { PageBar } from "@/features/shell/page-actions";
import { usePeekSize } from "@/features/shell/peek-size";

const load = () => Promise.all([clientsService.list(), clientsService.wizardOptions()]);
const LAYOUTS = new Set<string>(["table", "list", "board"] satisfies DataViewLayout[]);
const isLayout = (v: string | null | undefined): v is DataViewLayout => !!v && LAYOUTS.has(v);
/** How long the list waits after the last change before it remembers where it was. */
const REMEMBER_AFTER_MS = 600;
/** Archived or active clients: the address holds it, and the page reads it from there. */
const showArchived = (next: boolean) => setParam("archived", next ? "1" : null);

export function ClientsScreen() {
  const data = useResource(load);
  return <ScreenState resource={data}>{([list, options]) => <Clients list={list} options={options} reload={data.reload} />}</ScreenState>;
}

type Undo = () => void;
type Pending = PickRequest & { ids: string[]; resolve: (undo: Undo | undefined) => void };

/**
 * Every client as a table, list or board, with saved views, quick health
 * chips, bulk owner, tag and archive, a peek with the figures and a new
 * client wizard (N). The open view and layout live in `?view=` and
 * `?layout=`; `?archived=1` shows the archived ones, `?new=1` opens the
 * wizard. Filters, sort and columns come back on the next visit.
 */
function Clients({ list, options, reload }: { list: ClientList; options: ClientWizardOptions; reload: () => void }) {
  const router = useRouter();
  const params = useSearchParams();
  const save = useSave(reload);
  const money = React.useMemo(() => new Intl.NumberFormat("en-IE", { currency: list.currency, maximumFractionDigits: 0, style: "currency" }), [list.currency]);
  const [rows, setRows] = React.useState(list.rows);
  const [views, setViews] = React.useState(list.views);
  const [tags, setTags] = React.useState(list.tags);
  const archived = params.get("archived") === "1";
  const [creating, setCreating] = React.useState(() => params.get("new") === "1");
  const [pending, setPending] = React.useState<Pending | null>(null);

  // The view: the address first, then where the list was left, then All.
  const asked = params.get("view");
  const known = (id: string | null | undefined) => !!id && (id === DATA_VIEW_ALL || views.some((v) => v.id === id));
  const [viewId, setViewId] = React.useState(() => (known(asked) ? (asked as string) : known(list.memory?.viewId) ? (list.memory?.viewId as string) : DATA_VIEW_ALL));
  const remembered = list.memory?.viewId === viewId ? list.memory.state : undefined;
  const [layout, setLayout] = React.useState<DataViewLayout>(() => {
    const fromUrl = params.get("layout");
    if (isLayout(fromUrl)) return fromUrl;
    return remembered?.layout ?? views.find((v) => v.id === viewId)?.state.layout ?? "table";
  });

  // A link to another view of this page (a pinned one, ⌘K) lands here without a remount; `?new=1` opens the wizard.
  const [followed, setFollowed] = React.useState(() => params.toString());
  if (params.toString() !== followed) {
    setFollowed(params.toString());
    if (known(asked) && asked !== viewId) setViewId(asked as string);
    const l = params.get("layout");
    if (isLayout(l) && l !== layout) setLayout(l);
    if (params.get("new") === "1") setCreating(true);
  }
  // The address says what is on screen, also what came from memory, and forgets a request for the wizard.
  const showInAddress = React.useEffectEvent(() => {
    setParam("view", viewId === DATA_VIEW_ALL ? null : viewId);
    setParam("layout", layout === "table" ? null : layout);
  });
  React.useEffect(() => showInAddress(), []);
  React.useEffect(() => {
    if (creating) setParam("new", null);
  }, [creating]);

  useKeys({ n: () => setCreating(true) }, creating || pending !== null);

  // Remember where the list was, once changes settle.
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const viewRef = React.useRef(viewId);
  React.useEffect(() => {
    viewRef.current = viewId;
  }, [viewId]);
  const remember = (state: DataViewState) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => save(clientsService.remember)({ state, viewId: viewRef.current }), REMEMBER_AFTER_MS);
  };
  React.useEffect(() => () => clearTimeout(timer.current), []);

  const columns = React.useMemo(() => clientColumns({ locations: list.locations, money, staff: list.staff, today: list.today }), [list.locations, list.staff, list.today, money]);
  const shown = React.useMemo(() => rows.filter((r) => r.archived === archived), [rows, archived]);
  const counts = { active: rows.length - rows.filter((r) => r.archived).length, archived: rows.filter((r) => r.archived).length };

  /** Shows changes at once; the service gets them in order, and a refusal reloads what is stored. */
  const apply = (changed: ClientRow[]) => {
    const byId = new Map(changed.map((r) => [r.id, r]));
    setRows((all) => all.map((r) => byId.get(r.id) ?? r));
  };
  const patchLocal = (changes: { id: string; patch: ClientPatch }[]) => {
    const byId = new Map(changes.map((c) => [c.id, c.patch]));
    setRows((all) => all.map((r) => (byId.has(r.id) ? { ...r, ...byId.get(r.id) } : r)));
  };
  /** Changes rows now and in the service, and hands back how to put them back. */
  const change = (ids: string[], patchOf: (row: ClientRow) => ClientPatch | null, before: (row: ClientRow) => ClientPatch): Undo | undefined => {
    const picked = rows.filter((r) => ids.includes(r.id));
    const after = picked.flatMap((r) => {
      const patch = patchOf(r);
      return patch ? [{ id: r.id, patch }] : [];
    });
    if (!after.length) return undefined;
    const back = picked.filter((r) => after.some((a) => a.id === r.id)).map((r) => ({ id: r.id, patch: before(r) }));
    patchLocal(after);
    save(clientsService.change)(after);
    return () => {
      patchLocal(back);
      save(clientsService.change)(back);
    };
  };

  const ask = (request: PickRequest) => (ids: string[]) => new Promise<Undo | undefined>((resolve) => setPending({ ...request, ids, resolve }));
  const picked = (value: string) => {
    if (!pending) return;
    const { ids, resolve } = pending;
    if (pending.kind === "owner") resolve(change(ids, (r) => (r.owner === value ? null : { owner: value }), (r) => ({ owner: r.owner })));
    else {
      if (!tags.some((t) => t.toLowerCase() === value.toLowerCase())) setTags((all) => [...all, value]);
      resolve(change(ids, (r) => (r.tags.some((t) => t.toLowerCase() === value.toLowerCase()) ? null : { tags: [...r.tags, value] }), (r) => ({ tags: r.tags })));
    }
  };
  const closePick = () => {
    pending?.resolve(undefined);
    setPending(null);
  };

  const owners = (ids: string[]) => [...new Set(rows.filter((r) => ids.includes(r.id)).map((r) => r.owner))];
  const bulk: DataViewBulkAction[] = archived
    ? [{ icon: <UndoIcon className="size-3.5" />, id: "restore", label: "Restore", run: (ids) => change(ids, () => ({ archived: false }), () => ({ archived: true })) }]
    : [
        { icon: <UserCogIcon className="size-3.5" />, id: "owner", keepSelection: true, label: "Owner", run: (ids) => ask({ count: ids.length, current: owners(ids).length === 1 ? owners(ids)[0] : undefined, kind: "owner" })(ids) },
        { icon: <TagIcon className="size-3.5" />, id: "tag", keepSelection: true, label: "Tag", run: (ids) => ask({ count: ids.length, kind: "tag" })(ids) },
        { icon: <ArchiveIcon className="size-3.5" />, id: "archive", label: "Archive", run: (ids) => change(ids, () => ({ archived: true }), () => ({ archived: false })), tone: "destructive" },
      ];

  /** A card moved to another lane: the service decides, and a refusal puts it back. */
  const move = async (id: string, column: string, value: string) => {
    let patch: ClientPatch;
    if (column === "health") {
      const health = healthFrom(value);
      if (!health) throw new Error("No such health");
      patch = { health };
    } else if (column === "status" && (CLIENT_STATUSES as readonly string[]).includes(value)) patch = { status: value as ClientStatus };
    else if (column === "owner" && value) patch = { owner: value };
    else if (column === "location" && value) patch = { location: value };
    else throw new Error("Can't move there");
    try {
      apply(await clientsService.change([{ id, patch }]));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The client didn't move.");
      throw error;
    }
  };

  const changeView = (id: string) => {
    setViewId(id);
    setParam("view", id === DATA_VIEW_ALL ? null : id);
  };
  const changeLayout = (next: DataViewLayout) => {
    setLayout(next);
    setParam("layout", next === "table" ? null : next);
  };
  const changeViews = (next: DataViewSavedView[]) => {
    setViews(next);
    save(clientsService.saveViews)(next);
  };

  const peek = React.useCallback((row: ClientRow) => <ClientPeek money={money} row={row} today={list.today} />, [money, list.today]);
  const summary = (inView: readonly ClientRow[]) => {
    const mrr = inView.reduce((n, r) => n + r.mrr, 0);
    const owed = inView.reduce((n, r) => n + r.outstanding, 0);
    return `${money.format(mrr)} MRR${owed ? ` · ${money.format(owed)} outstanding` : ""}`;
  };

  const open = (row: ClientRow) => router.push(clientHref(row.id));
  const created = (row: ClientRow) => {
    setRows((all) => [...all, row]);
    router.push(clientHref(row.id));
  };

  const empty = archived ? (
    <Empty className="h-full">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <ArchiveIcon />
        </EmptyMedia>
        <EmptyTitle>No archived clients</EmptyTitle>
      </EmptyHeader>
      <EmptyContent>
        <Button onClick={() => showArchived(false)} size="sm" variant="outline">
          Active clients
        </Button>
      </EmptyContent>
    </Empty>
  ) : (
    <Empty className="h-full">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <BuildingIcon />
        </EmptyMedia>
        <EmptyTitle>No clients yet</EmptyTitle>
      </EmptyHeader>
      <EmptyContent>
        <Button onClick={() => setCreating(true)} size="sm" variant="outline">
          <PlusIcon className="size-3.5" /> New client <Kbd className="max-sm:hidden">N</Kbd>
        </Button>
      </EmptyContent>
    </Empty>
  );

  const sheetSize = usePeekSize("clients");
  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageBar
        actions={
          <Tooltip>
            <TooltipTrigger render={<Button aria-keyshortcuts="N" aria-label="New client" onClick={() => setCreating(true)} size="sm" />}>
              <PlusIcon className="size-3.5" /> <span className="max-lg:hidden">New client</span>
            </TooltipTrigger>
            <TooltipContent>
              New client <TooltipShortcut>N</TooltipShortcut>
            </TooltipContent>
          </Tooltip>
        }
        nav={
          <SegmentedControl aria-label="Which clients" onValueChange={(v) => v && showArchived(v === "archived")} value={archived ? "archived" : "active"}>
            <SegmentedControlItem size="sm" value="active">
              Active <span className="text-muted-foreground tabular-nums">{counts.active}</span>
            </SegmentedControlItem>
            <SegmentedControlItem size="sm" value="archived">
              Archived <span className="text-muted-foreground tabular-nums">{counts.archived}</span>
            </SegmentedControlItem>
          </SegmentedControl>
        }
      />
      <DataView
        {...sheetSize}
        bulkActions={bulk}
        card={["owner", "mrr", "renews"]}
        className="min-h-0 flex-1 rounded-none border-0"
        columns={columns}
        empty={empty}
        exportName={archived ? "clients-archived" : "clients"}
        getId={(r) => r.id}
        initialState={remembered}
        key={archived ? "archived" : "active"}
        layout={layout}
        list={{ meta: ["health", "mrr"], secondary: ["plan", "location", "owner"] }}
        noun={{ one: "client", other: "clients" }}
        onLayoutChange={changeLayout}
        onMove={move}
        onOpen={open}
        onStateChange={remember}
        onViewChange={changeView}
        onViewsChange={changeViews}
        peek={peek}
        quickFilter="health"
        rows={shown}
        summary={summary}
        viewId={viewId}
        views={views}
      />
      <PickDialog onClose={closePick} onPick={picked} request={pending} staff={list.staff} tags={tags} />
      <NewClient onCreated={created} onOpenChange={setCreating} open={creating} options={{ ...options, tags: tags.slice(0, 10) }} />
    </div>
  );
}
