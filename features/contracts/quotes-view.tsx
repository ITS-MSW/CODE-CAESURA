"use client";

import { useRouter } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/base/button";
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/base/empty";
import { CircleXIcon, FileTextIcon, HandshakeIcon, PlusIcon, SendIcon, Trash2Icon, UserCogIcon } from "@/components/base/icons";
import { Kbd } from "@/components/base/kbd";
import { toast } from "@/components/base/toast";
import { DataView, type DataViewBulkAction } from "@/components/blocks/data-view";
import { type Kpi, KpiStrip } from "@/components/blocks/kpi-strip";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { useSaver } from "@/lib/use-saver";
import { newQuoteHref, quoteHref } from "./links";
import { type OwnerRequest, OwnerDialog } from "./owner-dialog";
import { QuotePeek, quoteColumns, daysUntil } from "./quote-columns";
import { contractsService } from "./service";
import { isOpen, quoteStatusFrom } from "./status";
import type { QuoteList, QuoteRow } from "./types";
import { useKeptList, weekly } from "./use-kept-list";
import { usePeekSize } from "@/features/shell/peek-size";

const load = () => contractsService.quotes();
const NOUN = { one: "quote", other: "quotes" };
type Undo = () => void;

/** Every quote as a table, list or board, with its headline figures above. */
export function QuotesView() {
  const resource = useResource(load);
  return <ScreenState resource={resource}>{(data) => <Loaded data={data} reload={resource.reload} />}</ScreenState>;
}

/**
 * Quotes with saved views, status chips, bulk send, answers, owner and
 * delete (each with undo), a peek, CSV export and the month's total under
 * the rows. A board by status moves a quote along: Draft to Sent sends
 * it, Sent or Viewed to Accepted or Declined records the answer, and
 * Declined or Expired back to Draft starts its next version.
 */
function Loaded({ data, reload }: { data: QuoteList; reload: () => void }) {
  const router = useRouter();
  const save = useSaver(reload);
  const [rows, setRows] = React.useState(data.rows);
  const [owner, setOwner] = React.useState<(OwnerRequest & { ids: string[]; resolve: (undo: Undo | undefined) => void }) | null>(null);
  const money = React.useMemo(() => new Intl.NumberFormat("en-IE", { currency: data.currency, maximumFractionDigits: 0, style: "currency" }), [data.currency]);
  const kept = useKeptList({ memory: data.memory, remember: contractsService.rememberQuotes, save, saveViews: contractsService.saveQuoteViews, views: data.views });
  const columns = React.useMemo(() => quoteColumns({ locations: data.locations, money, staff: data.staff, today: data.today }), [data.locations, data.staff, data.today, money]);

  const apply = (changed: QuoteRow[]) => {
    const byId = new Map(changed.map((r) => [r.id, r]));
    setRows((all) => all.map((r) => byId.get(r.id) ?? r));
  };
  /** Runs a change in the service and shows its rows; a refusal says why and reloads what is stored. */
  const run = (call: () => Promise<QuoteRow[] | void>) =>
    save(async () => {
      const changed = await call();
      if (changed) apply(changed);
    });

  const pick = (ids: string[], ok: (r: QuoteRow) => boolean, none: string) => {
    const picked = rows.filter((r) => ids.includes(r.id) && ok(r)).map((r) => r.id);
    if (!picked.length) toast(none);
    return picked;
  };
  const undoable = (ids: string[]): Undo => () => run(() => contractsService.undoQuotes(ids));

  const bulk: DataViewBulkAction[] = [
    {
      icon: <SendIcon className="size-3.5" />,
      id: "send",
      label: "Send",
      run: (ids) => {
        const drafts = pick(ids, (r) => r.status === "draft" && !!r.customer, "None of those are drafts ready to send.");
        if (!drafts.length) return;
        setRows((all) => all.map((r) => (drafts.includes(r.id) ? { ...r, sent: data.today, status: "sent" } : r)));
        run(() => contractsService.sendQuotes(drafts));
        return undoable(drafts);
      },
    },
    {
      icon: <HandshakeIcon className="size-3.5" />,
      id: "accepted",
      label: "Accepted",
      run: (ids) => answer(ids, "accepted"),
    },
    {
      icon: <CircleXIcon className="size-3.5" />,
      id: "declined",
      label: "Declined",
      run: (ids) => answer(ids, "declined"),
    },
    {
      icon: <UserCogIcon className="size-3.5" />,
      id: "owner",
      keepSelection: true,
      label: "Owner",
      run: (ids) => {
        const owners = [...new Set(rows.filter((r) => ids.includes(r.id)).map((r) => r.owner))];
        return new Promise<Undo | undefined>((resolve) => setOwner({ count: ids.length, current: owners.length === 1 ? owners[0] : undefined, ids, noun: NOUN, resolve }));
      },
    },
    {
      icon: <Trash2Icon className="size-3.5" />,
      id: "delete",
      label: "Delete",
      run: (ids) => {
        const drafts = pick(ids, (r) => r.status === "draft", "Only drafts can be deleted.");
        if (!drafts.length) return;
        const gone = rows.filter((r) => drafts.includes(r.id));
        setRows((all) => all.filter((r) => !drafts.includes(r.id)));
        run(() => contractsService.deleteQuotes(drafts));
        return () => {
          setRows((all) => [...all, ...gone].toSorted((a, b) => b.created.localeCompare(a.created)));
          run(() => contractsService.restoreQuotes(drafts));
        };
      },
      tone: "destructive",
    },
  ];

  function answer(ids: string[], to: "accepted" | "declined") {
    const open = pick(ids, (r) => isOpen(r.status), "Only quotes waiting on an answer can take one.");
    if (!open.length) return;
    setRows((all) => all.map((r) => (open.includes(r.id) ? { ...r, decided: data.today, status: to } : r)));
    run(() => contractsService.decideQuotes(open, to));
    return undoable(open);
  }

  const pickedOwner = (name: string) => {
    if (!owner) return;
    const { ids, resolve } = owner;
    const before = rows.filter((r) => ids.includes(r.id) && r.owner !== name).map((r) => ({ id: r.id, patch: { owner: r.owner } }));
    if (!before.length) return resolve(undefined);
    const after = before.map((b) => ({ id: b.id, patch: { owner: name } }));
    setRows((all) => all.map((r) => (before.some((b) => b.id === r.id) ? { ...r, owner: name } : r)));
    run(() => contractsService.changeQuotes(after));
    resolve(() => {
      setRows((all) => all.map((r) => ({ ...r, owner: before.find((b) => b.id === r.id)?.patch.owner ?? r.owner })));
      run(() => contractsService.changeQuotes(before));
    });
  };
  const closeOwner = () => {
    owner?.resolve(undefined);
    setOwner(null);
  };

  /** A card moved on the board: the service decides, and a refusal puts it back. */
  const move = async (id: string, column: string, value: string) => {
    const row = rows.find((r) => r.id === id);
    try {
      if (!row) throw new Error("That quote no longer exists.");
      if (column === "owner") return apply(await contractsService.changeQuotes([{ id, patch: { owner: value } }]));
      const to = column === "status" ? quoteStatusFrom(value) : undefined;
      if (!to) throw new Error("Quotes move between statuses and owners.");
      if (to === "sent" && row.status === "draft") return apply(await contractsService.sendQuotes([id]));
      if ((to === "accepted" || to === "declined") && isOpen(row.status)) return apply(await contractsService.decideQuotes([id], to));
      if (to === "draft" && (row.status === "declined" || row.status === "expired")) return apply([await contractsService.reviseQuote(id)]);
      // Any other move is the board's undo, putting it back where it was.
      return apply(await contractsService.undoQuotes([id]));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The quote didn't move.");
      throw error;
    }
  };

  const open = rows.filter((r) => isOpen(r.status));
  const accepted = rows.filter((r) => r.status === "accepted");
  const decided = rows.filter((r) => r.status === "accepted" || r.status === "declined" || r.status === "expired");
  const soon = open.filter((r) => daysUntil(r.expires, data.today) <= 7);
  const recent = accepted.filter((r) => r.decided && daysUntil(r.decided, data.today) >= -30);
  const whole: Intl.NumberFormatOptions = { currency: data.currency, maximumFractionDigits: 0, style: "currency" };
  const kpis: Kpi[] = [
    { format: whole, hint: `${open.length} waiting`, label: "Open", trend: weekly(rows, data.today, (r) => r.sent, (r) => (isOpen(r.status) ? r.monthly : 0)), value: open.reduce((n, r) => n + r.monthly, 0) },
    { format: whole, hint: `${recent.length} in 30 days`, label: "Won", tone: "positive", trend: weekly(accepted, data.today, (r) => r.decided, (r) => r.monthly), value: recent.reduce((n, r) => n + r.monthly, 0) },
    { format: { maximumFractionDigits: 0, style: "percent" }, hint: `${accepted.length} of ${decided.length}`, label: "Win rate", tone: "muted", value: decided.length ? accepted.length / decided.length : 0 },
    { format: { maximumFractionDigits: 0 }, hint: "Within 7 days", label: "Expiring", tone: soon.length ? "warning" : "muted", value: soon.length },
  ];

  const peek = React.useCallback((row: QuoteRow) => <QuotePeek money={money} row={row} today={data.today} />, [money, data.today]);
  const summary = (inView: readonly QuoteRow[]) => {
    const seats = inView.reduce((n, r) => n + r.seats, 0);
    return `${money.format(inView.reduce((n, r) => n + r.monthly, 0))} a month · ${seats} ${seats === 1 ? "seat" : "seats"}`;
  };

  const sheetSize = usePeekSize("quotes");
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 p-3">
      <KpiStrip items={kpis} />
      <DataView
        {...sheetSize}
        {...kept}
        bulkActions={bulk}
        card={["customer", "monthly", "expires"]}
        className="min-h-[28rem] flex-1 rounded-xl"
        columns={columns}
        defaultSort={[{ dir: "desc", id: "created" }]}
        empty={
          <Empty className="h-full">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FileTextIcon />
              </EmptyMedia>
              <EmptyTitle>No quotes yet</EmptyTitle>
            </EmptyHeader>
            <EmptyContent>
              <Button onClick={() => router.push(newQuoteHref())} size="sm" variant="outline">
                <PlusIcon className="size-3.5" /> New quote <Kbd className="max-sm:hidden">N</Kbd>
              </Button>
            </EmptyContent>
          </Empty>
        }
        exportName="quotes"
        getId={(r) => r.id}
        list={{ meta: ["status", "monthly"], secondary: ["customer", "plan", "owner"] }}
        noun={NOUN}
        onMove={move}
        onOpen={(row) => router.push(quoteHref(row.id))}
        peek={peek}
        quickFilter="status"
        rows={rows}
        summary={summary}
      />
      <OwnerDialog onClose={closeOwner} onPick={pickedOwner} request={owner} staff={data.staff} />
    </div>
  );
}
