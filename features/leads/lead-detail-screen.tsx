"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/base/button";
import { ArrowLeftIcon, BuildingIcon, ChevronLeftIcon, ChevronRightIcon } from "@/components/base/icons";
import { toast } from "@/components/base/toast";
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from "@/components/base/tooltip";
import { NotFound } from "@/components/blocks/not-found";
import { type Lead, type LeadActivity, LeadRecord, type LeadRecordTab, type LeadTask, type LeadTour, type LeadUpdate } from "@/components/screens/lead-record";
import { ScreenState } from "@/features/shell/screen-state";
import { useKeys } from "@/lib/use-keys";
import { useResource } from "@/lib/use-resource";
import { setParam, useSaver } from "@/lib/use-saver";
import { clientHref, leadHref, newQuoteHref, quoteHref } from "./links";
import { leadsService } from "./service";
import type { LeadDetail, LeadQuote, LeadRow } from "./types";

const TABS = new Set<string>(["overview", "activity", "quotes", "tasks"] satisfies LeadRecordTab[]);
const isTab = (value: string | null): value is LeadRecordTab => value !== null && TABS.has(value);
/** Keeps the open tab in `?tab=`. */
const showTab = (tab: LeadRecordTab) => setParam("tab", tab === "overview" ? null : tab);
const mail = (email: string) => {
  window.location.href = `mailto:${email}`;
};
/** Where the list shows this lead: open, won or lost. */
const listHref = (stage: Lead["stage"]) => (stage === "won" ? "/leads?show=won" : stage === "lost" ? "/leads?show=lost" : "/leads");

export function LeadDetailScreen({ id }: { id: string }) {
  const load = React.useCallback(() => leadsService.get(id), [id]);
  const detail = useResource(load);
  return <ScreenState resource={detail}>{(found) => (found ? <LeadDetailView detail={found} key={found.row.id} reload={detail.reload} /> : <NoSuchLead id={id} />)}</ScreenState>;
}

/**
 * One lead's record under a bar that steps to the previous or next lead
 * (K, J) and, once it is won, opens the client it became. Every change
 * inside the record is saved as it happens, undo included, in the order
 * it was made; the open tab lives in `?tab=`. Quotes open in contracts.
 */
function LeadDetailView({ detail, reload }: { detail: LeadDetail; reload: () => void }) {
  const router = useRouter();
  const params = useSearchParams();
  const asked = params.get("tab");
  const tab = isTab(asked) ? asked : "overview";
  // One queue for every change, converting included, so nothing lands out of order.
  const run = useSaver(reload);
  const save = React.useCallback(<A extends unknown[]>(call: (...args: A) => Promise<unknown>) => (...args: A) => run(() => call(...args)), [run]);
  const { row, prev, next } = detail;
  const id = row.id;
  const [clientId, setClientId] = React.useState(row.clientId);
  const go = (to: { id: string }) => router.push(leadHref(to.id, tab));
  const openClient = clientId ? () => router.push(clientHref(clientId)) : undefined;

  // The record answers its own keys while it has focus; these work from anywhere on the page.
  useKeys({ j: () => next && go(next), k: () => prev && go(prev) });

  /** Makes the client after any change still on its way; a refusal says why and leaves the lead as it was. */
  const convert = (lead: Lead) =>
    new Promise<void>((resolve, reject) =>
      run(async () => {
        try {
          const made = await leadsService.convert(id, lead);
          setClientId(made.clientId);
          toast.success(`${made.clientName} is a client`, { action: { label: "Open", onAction: () => router.push(clientHref(made.clientId)) } });
          resolve();
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Couldn't make the client.");
          reject(error);
        }
      }),
    );

  return (
    <div className="flex min-h-full flex-col">
      <div className="sticky top-0 z-10 flex h-11 shrink-0 items-center gap-1 border-b bg-background/95 px-3 backdrop-blur">
        <Button render={<Link href={listHref(clientId ? "won" : row.stage)} />} size="sm" variant="ghost">
          <ArrowLeftIcon className="size-3.5" variant="stroke" /> <span className="max-sm:sr-only">Leads</span>
        </Button>
        <div className="flex items-center">
          <Step label={prev ? `Previous: ${prev.name}` : undefined} onClick={() => prev && go(prev)} shortcut="K">
            <ChevronLeftIcon className="size-4" />
          </Step>
          <Step label={next ? `Next: ${next.name}` : undefined} onClick={() => next && go(next)} shortcut="J">
            <ChevronRightIcon className="size-4" />
          </Step>
        </div>
        {clientId && (
          <Tooltip>
            <TooltipTrigger render={<Button aria-label={`${row.name} in Clients`} className="ms-auto" render={<Link href={clientHref(clientId)} />} size="icon-sm" variant="ghost" />}>
              <BuildingIcon className="size-3.5" />
            </TooltipTrigger>
            <TooltipContent>Client</TooltipContent>
          </Tooltip>
        )}
      </div>
      <LeadRecord
        {...detail.record}
        className="flex-1 rounded-none border-0"
        initialTab={tab}
        onActivityAdd={save((entry: LeadActivity) => leadsService.addActivity(id, entry))}
        onActivityRemove={save((entryId: string) => leadsService.removeActivity(id, entryId))}
        onActivityRestore={save((entry: LeadActivity, index: number) => leadsService.restoreActivity(id, entry, index))}
        onBookTour={save((tour: LeadTour) => leadsService.bookTour(id, tour))}
        onConvert={convert}
        onEmail={mail}
        onNewQuote={() => router.push(newQuoteHref(id))}
        onOpenClient={openClient}
        onOpenQuote={(quoteId) => router.push(quoteHref(quoteId))}
        onPanelChange={save(leadsService.setPanel)}
        onQuoteUpdate={save((quoteId: string, fields: Partial<Pick<LeadQuote, "status" | "sent">>) => leadsService.updateQuote(id, quoteId, fields))}
        onTabChange={showTab}
        onTaskAdd={save((task: LeadTask) => leadsService.addTask(id, task))}
        onTaskRemove={save((taskId: string) => leadsService.removeTask(id, taskId))}
        onTaskRestore={save((task: LeadTask, index: number) => leadsService.restoreTask(id, task, index))}
        onTaskUpdate={save((taskId: string, fields: Partial<Pick<LeadTask, "text" | "due" | "done">>) => leadsService.updateTask(id, taskId, fields))}
        onTourCancel={save((tour: LeadTour) => leadsService.cancelTour(id, tour))}
        onUpdate={save((fields: LeadUpdate) => leadsService.update(id, fields))}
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

const loadAll = () => leadsService.list();

/** An address with no lead behind it, measured against the leads there are. */
function NoSuchLead({ id }: { id: string }) {
  const list = useResource(loadAll);
  return <ScreenState resource={list}>{({ rows }) => <Missing id={id} rows={rows} />}</ScreenState>;
}

function Missing({ id, rows }: { id: string; rows: LeadRow[] }) {
  return (
    <div className="grid min-h-full place-items-center p-6">
      <NotFound className="w-full max-w-lg" homeHref="/dashboard" pages={[{ path: "/leads", title: "Leads" }, ...rows.map((r) => ({ path: leadHref(r.id), title: r.name }))]} path={leadHref(id)} />
    </div>
  );
}
