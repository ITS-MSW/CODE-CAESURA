"use client";

import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "@/components/base/toast";
import { SalesPipeline } from "@/components/screens/sales-pipeline";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { useSaver } from "@/lib/use-saver";
import { clientHref, leadHref } from "./links";
import { leadsService } from "./service";
import type { Deal, DealActivity, LeadActivity, LeadPipeline, PipelineFilters, PipelineView as Layout } from "./types";

const loadPipeline = () => leadsService.pipeline();

/** How long a deal stays won on the board before its client is made, so the move's undo still takes it back. */
const WIN_AFTER_MS = 6500;

/**
 * The leads as the library's sales pipeline: open stages as columns
 * worth their total and weighted value, a forecast against the monthly
 * targets, won and lost to the side. Read fresh from the leads on every
 * visit, so a move made in the list or a record shows here.
 */
export function PipelineView() {
  const pipeline = useResource(loadPipeline);
  return <ScreenState resource={pipeline}>{(data) => <Pipeline data={data} reload={pipeline.reload} />}</ScreenState>;
}

type Fields = Partial<Omit<Deal, "id" | "activity">>;
type Timeline = { log: LeadActivity[]; unlog: string[] };

const visitId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const entryOf = (a: DealActivity, id: string): LeadActivity => ({ at: a.at, by: a.by, id, kind: a.kind, text: a.text });
/** A card's fields without its stage, for a won move held back or taken back. */
const unstaged = ({ stage: _s, since: _d, lostFrom: _f, lostReason: _r, ...rest }: Fields): Fields => rest;

/**
 * Every change on the board lands on the lead it is, in the order it was
 * made: moves, numbers, next steps and timeline entries. Quick adds
 * become leads and their undo takes them out. Won waits out the move's
 * undo, or until the move-in day is picked, then makes the client. Board
 * or table and the filters are kept for the next visit.
 */
function Pipeline({ data, reload }: { data: LeadPipeline; reload: () => void }) {
  const router = useRouter();
  const run = useSaver(reload);
  const [visit] = React.useState(visitId);
  /** Entries the leads already keep, under their own ids. */
  const [kept] = React.useState(() => new Set(data.deals.flatMap((d) => d.activity.map((a) => a.id))));
  /** Quick-added deals by the pipeline's id, once their lead exists. */
  const leads = React.useRef(new Map<string, string>());
  /** The pipeline numbers its own entries; they are kept under ids of this visit, so a later visit's can't collide. */
  const entries = React.useRef(new Map<string, string>());
  /** The entries each deal showed last, so a change tells what it added and what it took back. */
  const shown = React.useRef(new Map(data.deals.map((d) => [d.id, new Set(d.activity.map((a) => a.id))])));
  /** Deals moved to Won whose client isn't made yet, with the move-in day once it is picked. */
  const winning = React.useRef(new Map<string, { timer: ReturnType<typeof setTimeout>; start?: string }>());

  const leadOf = (dealId: string) => leads.current.get(dealId) ?? dealId;
  const keptId = (entryId: string) => {
    if (kept.has(entryId)) return entryId;
    const known = entries.current.get(entryId) ?? `${visit}-${entryId}`;
    entries.current.set(entryId, known);
    return known;
  };
  /** What a deal's timeline added and took back since it was last told. */
  const diff = (dealId: string, activity: DealActivity[]): Timeline => {
    const before = shown.current.get(dealId) ?? new Set<string>();
    const now = new Set(activity.map((a) => a.id));
    shown.current.set(dealId, now);
    return {
      log: activity.filter((a) => !before.has(a.id)).map((a) => entryOf(a, keptId(a.id))),
      unlog: [...before].filter((id) => !now.has(id)).map(keptId),
    };
  };
  const save = (dealId: string, fields: Fields, timeline: Timeline) => {
    if (!Object.keys(fields).length && !timeline.log.length && !timeline.unlog.length) return;
    run(() => leadsService.updateDeal(leadOf(dealId), { fields, ...timeline }));
  };

  const win = (dealId: string) => {
    const pending = winning.current.get(dealId);
    if (!pending) return;
    clearTimeout(pending.timer);
    winning.current.delete(dealId);
    run(async () => {
      const made = await leadsService.updateDeal(leadOf(dealId), { fields: { stage: "won", ...(pending.start && { start: pending.start }) } });
      if (made) toast.success(`${made.clientName} is a client`, { action: { label: "Open", onAction: () => router.push(clientHref(made.clientId)) } });
    });
  };
  // Leaving the page makes the clients still waiting, since the board's undo leaves with it.
  const winAll = React.useRef(() => {});
  React.useEffect(() => {
    winAll.current = () => {
      for (const id of winning.current.keys()) win(id);
    };
  });
  React.useEffect(() => () => winAll.current(), []);

  const change = (dealId: string, all: Partial<Omit<Deal, "id">>) => {
    const { activity, ...fields } = all;
    const timeline = activity ? diff(dealId, activity) : { log: [], unlog: [] };
    const pending = winning.current.get(dealId);
    if (fields.stage === "won") {
      // Held back until its undo has passed; the rest of the card saves now.
      winning.current.set(dealId, { start: fields.start, timer: setTimeout(() => win(dealId), WIN_AFTER_MS) });
      return save(dealId, unstaged(fields), timeline);
    }
    if (pending && fields.stage !== undefined) {
      // Taken back before the client was made: the lead never left its stage.
      clearTimeout(pending.timer);
      winning.current.delete(dealId);
      return save(dealId, unstaged(fields), timeline);
    }
    save(dealId, fields, timeline);
    if (pending && fields.start !== undefined) {
      // The move-in day answers Won's question, so the client is made from it now.
      pending.start = fields.start;
      win(dealId);
    }
  };

  const add = (deal: Deal) => {
    shown.current.set(deal.id, new Set(deal.activity.map((a) => a.id)));
    const log = deal.activity.map((a) => entryOf(a, keptId(a.id)));
    run(async () => {
      const row = await leadsService.addDeal(deal, log);
      leads.current.set(deal.id, row.id);
    });
  };
  const remove = (dealId: string) =>
    run(async () => {
      await leadsService.removeDeal(leadOf(dealId));
      leads.current.delete(dealId);
    });
  // A quick add still saving opens once its lead exists.
  const open = (dealId: string) => {
    if (data.deals.some((d) => d.id === dealId) || leads.current.has(dealId)) router.push(leadHref(leadOf(dealId)));
    else run(async () => router.push(leadHref(leadOf(dealId))));
  };

  return (
    <SalesPipeline
      {...data}
      className="min-h-0 flex-1 rounded-none border-0"
      onDealAdd={add}
      onDealChange={change}
      onDealRemove={remove}
      onFiltersChange={(filters: PipelineFilters) => run(() => leadsService.rememberPipeline({ filters }))}
      onOpenDeal={open}
      onTourBook={(tour, dealId) => run(() => leadsService.bookTour(leadOf(dealId), tour))}
      onViewChange={(view: Layout) => run(() => leadsService.rememberPipeline({ view }))}
    />
  );
}
