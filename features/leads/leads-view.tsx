"use client";

import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/base/button";
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/base/empty";
import { BanIcon, FlameIcon, KanbanIcon, PlusIcon, TrophyIcon, UndoIcon, UserCogIcon } from "@/components/base/icons";
import { Kbd } from "@/components/base/kbd";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control";
import { toast } from "@/components/base/toast";
import { DATA_VIEW_ALL, DataView, type DataViewBulkAction, type DataViewLayout, type DataViewSavedView, type DataViewState } from "@/components/blocks/data-view";
import { setParam, useSave } from "@/lib/use-saver";
import { LeadPeek, leadColumns, STAGE_LABEL, STAGE_ODDS, stageFrom } from "./lead-columns";
import { leadHref } from "./links";
import { type PickRequest, PickDialog } from "./pick-dialog";
import { leadsService } from "./service";
import type { LeadList, LeadPatch, LeadRow, LeadStage } from "./types";
import { usePeekSize } from "@/features/shell/peek-size";

const LAYOUTS = new Set<string>(["table", "list", "board"] satisfies DataViewLayout[]);
const isLayout = (v: string | null | undefined): v is DataViewLayout => !!v && LAYOUTS.has(v);
/** How long the list waits after the last change before it remembers where it was. */
const REMEMBER_AFTER_MS = 600;
const BUCKETS = ["open", "won", "lost"] as const;
type Bucket = (typeof BUCKETS)[number];
const bucketOf = (stage: LeadStage): Bucket => (stage === "won" ? "won" : stage === "lost" ? "lost" : "open");
/** The lanes a board offers in each part of the list: lost is a lane to drop into, won goes through Convert. */
const LANES: Record<Bucket, LeadStage[]> = { lost: ["lost"], open: ["new", "contacted", "tour", "proposal", "lost"], won: ["won"] };
const showBucket = (next: Bucket) => setParam("show", next === "open" ? null : next);
const batchId = () => `b-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

/** What undoing a stage move puts back. */
const was = (r: LeadRow): LeadPatch => ({ lostReason: r.lostReason, stage: r.stage });

type Undo = () => void;
type Pending = PickRequest & { resolve: (value: string | null) => void };

/**
 * Every lead as a table, list or board by stage, with saved views, heat
 * chips, bulk owner, stage and lost, a peek with the numbers and export.
 * Open, won and lost leads sit apart (`?show=`); the open saved view is
 * `?view=` and the layout `?layout=`, and filters, sort and columns come
 * back on the next visit. A card dropped on Lost asks why first.
 */
export function LeadsView({ list, reload, slot, onNew }: { list: LeadList; reload: () => void; slot: HTMLElement | null; onNew: () => void }) {
  const router = useRouter();
  const params = useSearchParams();
  const save = useSave(reload);
  const money = React.useMemo(() => new Intl.NumberFormat("en-IE", { currency: list.currency, maximumFractionDigits: 0, style: "currency" }), [list.currency]);
  const [rows, setRows] = React.useState(list.rows);
  const [views, setViews] = React.useState(list.views);
  const [pending, setPending] = React.useState<Pending | null>(null);
  const shownBucket = params.get("show");
  const bucket: Bucket = shownBucket === "won" || shownBucket === "lost" ? shownBucket : "open";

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

  // A link to another view of this page (a pinned one, ⌘K) lands here without a remount.
  const [followed, setFollowed] = React.useState(() => params.toString());
  if (params.toString() !== followed) {
    setFollowed(params.toString());
    if (known(asked) && asked !== viewId) setViewId(asked as string);
    const l = params.get("layout");
    if (isLayout(l) && l !== layout) setLayout(l);
  }
  // The address says what is on screen, also what came from memory.
  const showInAddress = React.useEffectEvent(() => {
    setParam("view", viewId === DATA_VIEW_ALL ? null : viewId);
    setParam("layout", layout === "table" ? null : layout);
  });
  React.useEffect(() => showInAddress(), []);

  // Remember where the list was, once changes settle.
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const viewRef = React.useRef(viewId);
  React.useEffect(() => {
    viewRef.current = viewId;
  }, [viewId]);
  const remember = (state: DataViewState) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => save(leadsService.remember)({ state, viewId: viewRef.current }), REMEMBER_AFTER_MS);
  };
  React.useEffect(() => () => clearTimeout(timer.current), []);

  const stages = React.useMemo(() => LANES[bucket].map((s) => STAGE_LABEL[s]), [bucket]);
  const columns = React.useMemo(() => leadColumns({ locations: list.locations, money, staff: list.staff, stages, today: list.today }), [list.locations, list.staff, list.today, money, stages]);
  const shown = React.useMemo(() => rows.filter((r) => bucketOf(r.stage) === bucket), [rows, bucket]);
  const counts = Object.fromEntries(BUCKETS.map((b) => [b, rows.filter((r) => bucketOf(r.stage) === b).length])) as Record<Bucket, number>;

  /** Shows the service's answer, which knows the stage dates and the new heat. */
  const apply = (changed: LeadRow[]) => {
    const byId = new Map(changed.map((r) => [r.id, r]));
    setRows((all) => all.map((r) => byId.get(r.id) ?? r));
  };
  const patchLocal = (changes: { id: string; patch: LeadPatch }[]) => {
    const byId = new Map(changes.map((c) => [c.id, c.patch]));
    setRows((all) =>
      all.map((r) => {
        const p = byId.get(r.id);
        if (!p) return r;
        const stage = p.stage ?? r.stage;
        const moved = stage !== r.stage;
        return {
          ...r,
          ...(p.owner !== undefined && { owner: p.owner }),
          ...(p.tags !== undefined && { tags: p.tags }),
          ...(moved && { lostFrom: stage === "lost" ? r.stage : null, lostReason: stage === "lost" ? (p.lostReason ?? null) : null, since: list.today, stage }),
        };
      }),
    );
  };
  /** Changes rows now and in the service, and hands back how to put them back, log entries included. */
  const change = (ids: string[], patchOf: (row: LeadRow) => LeadPatch | null, before: (row: LeadRow) => LeadPatch): Undo | undefined => {
    const picked = rows.filter((r) => ids.includes(r.id));
    const after = picked.flatMap((r) => {
      const patch = patchOf(r);
      return patch ? [{ id: r.id, patch }] : [];
    });
    if (!after.length) return undefined;
    const back = picked.filter((r) => after.some((a) => a.id === r.id)).map((r) => ({ id: r.id, patch: before(r) }));
    const batch = batchId();
    patchLocal(after);
    save(leadsService.change)(after, { batch });
    return () => {
      patchLocal(back);
      save(leadsService.change)(back, { batch, undo: true });
    };
  };

  /** Opens the chooser and waits for the pick; closing it answers null. */
  const ask = (request: PickRequest) => new Promise<string | null>((resolve) => setPending({ ...request, resolve }));
  const closePick = () => {
    pending?.resolve(null);
    setPending(null);
  };
  const picked = (value: string) => {
    pending?.resolve(value);
    setPending(null);
  };

  const one = (ids: string[]) => (ids.length === 1 ? rows.find((r) => r.id === ids[0]) : undefined);
  const same = <T,>(ids: string[], of: (r: LeadRow) => T) => {
    const values = [...new Set(rows.filter((r) => ids.includes(r.id)).map(of))];
    return values.length === 1 ? values[0] : undefined;
  };
  const setOwner = async (ids: string[]) => {
    const owner = await ask({ count: ids.length, current: same(ids, (r) => r.owner), kind: "owner" });
    return owner ? change(ids, (r) => (r.owner === owner ? null : { owner }), (r) => ({ owner: r.owner })) : undefined;
  };
  const setStage = async (ids: string[]) => {
    const value = await ask({ count: ids.length, current: same(ids, (r) => r.stage), kind: "stage" });
    const stage = value as LeadStage | null;
    return stage ? change(ids, (r) => (r.stage === stage || r.clientId ? null : { stage }), was) : undefined;
  };
  const markLost = async (ids: string[]) => {
    const reason = await ask({ count: ids.length, kind: "lost", name: one(ids)?.name });
    return reason ? change(ids, (r) => (r.stage === "lost" ? null : { lostReason: reason, stage: "lost" }), was) : undefined;
  };
  const reopen = (ids: string[]) => change(ids, (r) => (r.stage === "lost" ? { stage: r.lostFrom && r.lostFrom !== "lost" ? r.lostFrom : "contacted" } : null), was);

  const bulk: DataViewBulkAction[] =
    bucket === "lost"
      ? [
          { icon: <UndoIcon className="size-3.5" />, id: "reopen", label: "Reopen", run: reopen },
          { icon: <UserCogIcon className="size-3.5" />, id: "owner", keepSelection: true, label: "Owner", run: setOwner },
        ]
      : bucket === "won"
        ? [{ icon: <UserCogIcon className="size-3.5" />, id: "owner", keepSelection: true, label: "Owner", run: setOwner }]
        : [
            { icon: <UserCogIcon className="size-3.5" />, id: "owner", keepSelection: true, label: "Owner", run: setOwner },
            { icon: <KanbanIcon className="size-3.5" />, id: "stage", keepSelection: true, label: "Stage", run: setStage },
            { icon: <BanIcon className="size-3.5" />, id: "lost", label: "Lost", run: markLost, tone: "destructive" },
          ];

  /** A card moved to another lane: Lost asks why first, Won goes through the record, a refusal puts it back. */
  const move = async (id: string, column: string, value: string) => {
    const row = rows.find((r) => r.id === id);
    if (!row) throw new Error("No such lead");
    let patch: LeadPatch;
    if (column === "stage") {
      const stage = stageFrom(value);
      if (!stage) throw new Error("No such stage");
      if (stage === "won") {
        toast(`Convert ${row.name} from its record`, { action: { label: "Open", onAction: () => router.push(leadHref(id)) } });
        throw new Error("Won goes through Convert");
      }
      if (stage === "lost") {
        const reason = await ask({ count: 1, kind: "lost", name: row.name });
        if (!reason) throw new Error("Not lost");
        patch = { lostReason: reason, stage };
      } else patch = { stage };
    } else if (column === "owner" && value) patch = { owner: value };
    else throw new Error("Can't move there");
    try {
      apply(await leadsService.change([{ id, patch }]));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The lead didn't move.");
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
    save(leadsService.saveViews)(next);
  };

  const peek = React.useCallback((row: LeadRow) => <LeadPeek money={money} row={row} today={list.today} />, [money, list.today]);
  const summary = (inView: readonly LeadRow[]) => {
    const total = inView.reduce((n, r) => n + r.value, 0);
    const weighted = inView.reduce((n, r) => n + r.value * STAGE_ODDS[r.stage], 0);
    return bucket === "open" ? `${money.format(total)} · ${money.format(weighted)} weighted` : money.format(total);
  };

  const buckets = (
    <SegmentedControl aria-label="Which leads" onValueChange={(v) => BUCKETS.includes(v as Bucket) && showBucket(v as Bucket)} value={bucket}>
      {BUCKETS.map((b) => (
        <SegmentedControlItem key={b} size="sm" value={b}>
          {b === "open" ? "Open" : b === "won" ? "Won" : "Lost"} <span className="text-muted-foreground tabular-nums">{counts[b]}</span>
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );

  const empty =
    bucket === "open" ? (
      <Empty className="h-full">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FlameIcon />
          </EmptyMedia>
          <EmptyTitle>No open leads</EmptyTitle>
        </EmptyHeader>
        <EmptyContent>
          <Button onClick={onNew} size="sm" variant="outline">
            <PlusIcon className="size-3.5" /> New lead <Kbd className="max-sm:hidden">N</Kbd>
          </Button>
        </EmptyContent>
      </Empty>
    ) : (
      <Empty className="h-full">
        <EmptyHeader>
          <EmptyMedia variant="icon">{bucket === "won" ? <TrophyIcon /> : <BanIcon />}</EmptyMedia>
          <EmptyTitle>{bucket === "won" ? "Nothing won yet" : "Nothing lost"}</EmptyTitle>
        </EmptyHeader>
        <EmptyContent>
          <Button onClick={() => showBucket("open")} size="sm" variant="outline">
            Open leads
          </Button>
        </EmptyContent>
      </Empty>
    );

  const sheetSize = usePeekSize("leads");
  return (
    <>
      {slot && createPortal(buckets, slot)}
      <DataView
        {...sheetSize}
        bulkActions={bulk}
        card={["value", "temperature", "next"]}
        className="min-h-0 flex-1 rounded-none border-0"
        columns={columns}
        defaultGroup="stage"
        empty={empty}
        exportName={bucket === "open" ? "leads" : `leads-${bucket}`}
        getId={(r) => r.id}
        initialState={remembered}
        key={bucket}
        layout={layout}
        list={{ meta: ["temperature", "value"], secondary: ["stage", "owner", "next"] }}
        noun={{ one: "lead", other: "leads" }}
        onLayoutChange={changeLayout}
        onMove={move}
        onOpen={(row) => router.push(leadHref(row.id))}
        onStateChange={remember}
        onViewChange={changeView}
        onViewsChange={changeViews}
        peek={peek}
        quickFilter="temperature"
        rows={shown}
        summary={summary}
        viewId={viewId}
        views={views}
      />
      <PickDialog onClose={closePick} onPick={picked} reasons={list.lostReasons} request={pending} staff={list.staff} />
    </>
  );
}
