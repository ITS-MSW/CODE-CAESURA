"use client";

import { useRouter } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/base/button";
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/base/empty";
import { PlusIcon, Repeat2Icon, ScrollTextIcon, SendIcon, UserCogIcon, ZapOffIcon } from "@/components/base/icons";
import { Kbd } from "@/components/base/kbd";
import { toast } from "@/components/base/toast";
import { DataView, type DataViewBulkAction } from "@/components/blocks/data-view";
import { type Kpi, KpiStrip } from "@/components/blocks/kpi-strip";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { useSaver } from "@/lib/use-saver";
import { ContractPeek, contractColumns } from "./contract-columns";
import { contractHref, newContractHref } from "./links";
import { type OwnerRequest, OwnerDialog } from "./owner-dialog";
import { daysUntil } from "./quote-columns";
import { contractsService } from "./service";
import { contractStatusFrom, isLive } from "./status";
import type { ContractList, ContractPatch, ContractRow } from "./types";
import { useKeptList, weekly } from "./use-kept-list";
import { usePeekSize } from "@/features/shell/peek-size";

const load = () => contractsService.contracts();
const NOUN = { one: "contract", other: "contracts" };
type Undo = () => void;
type Change = { id: string; patch: ContractPatch };

/** Every contract as a table, list or board, with its headline figures above. */
export function ContractsView() {
  const resource = useResource(load);
  return <ScreenState resource={resource}>{(data) => <Loaded data={data} reload={resource.reload} />}</ScreenState>;
}

/**
 * Contracts with saved views, status chips, bulk owner, auto-renew and
 * send for signature (each with undo), a peek, CSV export and what the
 * rows bring in a month. On a board by owner a card changes hands; by
 * status, a draft moved to Awaiting signature goes out.
 */
function Loaded({ data, reload }: { data: ContractList; reload: () => void }) {
  const router = useRouter();
  const save = useSaver(reload);
  const [rows, setRows] = React.useState(data.rows);
  const [owner, setOwner] = React.useState<(OwnerRequest & { ids: string[]; resolve: (undo: Undo | undefined) => void }) | null>(null);
  const money = React.useMemo(() => new Intl.NumberFormat("en-IE", { currency: data.currency, maximumFractionDigits: 0, style: "currency" }), [data.currency]);
  const kept = useKeptList({ memory: data.memory, remember: contractsService.rememberContracts, save, saveViews: contractsService.saveContractViews, views: data.views });
  const columns = React.useMemo(() => contractColumns({ locations: data.locations, money, staff: data.staff, today: data.today }), [data.locations, data.staff, data.today, money]);

  const apply = (changed: ContractRow[]) => {
    const byId = new Map(changed.map((r) => [r.id, r]));
    setRows((all) => all.map((r) => byId.get(r.id) ?? r));
  };
  /** Shows a change at once, keeps it through the service, and hands back how to put it back. */
  const change = (after: Change[], before: Change[]): Undo | undefined => {
    if (!after.length) return undefined;
    const local = (list: Change[]) => setRows((all) => all.map((r) => ({ ...r, ...list.find((c) => c.id === r.id)?.patch })));
    local(after);
    save(async () => apply(await contractsService.changeContracts(after)));
    return () => {
      local(before);
      save(async () => apply(await contractsService.changeContracts(before)));
    };
  };
  const only = (ids: string[], ok: (r: ContractRow) => boolean, none: string) => {
    const picked = rows.filter((r) => ids.includes(r.id) && ok(r));
    if (!picked.length) toast(none);
    return picked;
  };
  const renew = (ids: string[], on: boolean) => {
    const picked = only(ids, (r) => r.autoRenew !== on && r.status !== "ended" && !(on && r.endsOn), on ? "Those already renew, have ended or are ending." : "None of those renew automatically.");
    return change(
      picked.map((r) => ({ id: r.id, patch: { autoRenew: on } })),
      picked.map((r) => ({ id: r.id, patch: { autoRenew: r.autoRenew } })),
    );
  };

  const bulk: DataViewBulkAction[] = [
    {
      icon: <SendIcon className="size-3.5" />,
      id: "send",
      label: "Send to sign",
      run: (ids) => {
        const drafts = only(ids, (r) => r.status === "draft", "None of those are drafts.");
        return change(
          drafts.map((r) => ({ id: r.id, patch: { status: "awaiting" } })),
          drafts.map((r) => ({ id: r.id, patch: { status: "draft" } })),
        );
      },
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
    { icon: <Repeat2Icon className="size-3.5" />, id: "renew-on", label: "Auto-renew", run: (ids) => renew(ids, true) },
    { icon: <ZapOffIcon className="size-3.5" />, id: "renew-off", label: "Stop auto-renew", run: (ids) => renew(ids, false) },
  ];

  const pickedOwner = (name: string) => {
    if (!owner) return;
    const picked = rows.filter((r) => owner.ids.includes(r.id) && r.owner !== name);
    owner.resolve(
      change(
        picked.map((r) => ({ id: r.id, patch: { owner: name } })),
        picked.map((r) => ({ id: r.id, patch: { owner: r.owner } })),
      ),
    );
  };
  const closeOwner = () => {
    owner?.resolve(undefined);
    setOwner(null);
  };

  /** A card moved on the board: the service decides, and a refusal puts it back. */
  const move = async (id: string, column: string, value: string) => {
    let patch: ContractPatch;
    if (column === "owner") patch = { owner: value };
    else if (column === "status" && contractStatusFrom(value)) patch = { status: contractStatusFrom(value) };
    else {
      toast.error("Contracts move between owners, or from draft to signing.");
      throw new Error("Can't move there");
    }
    try {
      apply(await contractsService.changeContracts([{ id, patch }]));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The contract didn't move.");
      throw error;
    }
  };

  const live = rows.filter((r) => isLive(r.status));
  const signing = rows.filter((r) => r.status === "draft" || r.status === "awaiting");
  const renewing = live.filter((r) => !r.endsOn && daysUntil(r.renews, data.today) <= 90);
  const ending = live.filter((r) => r.endsOn);
  const whole: Intl.NumberFormatOptions = { currency: data.currency, maximumFractionDigits: 0, style: "currency" };
  const kpis: Kpi[] = [
    { format: whole, hint: `${live.length} live`, label: "Contracted", trend: cumulative(weekly(live, data.today, (r) => r.start, (r) => r.monthly), sum(live)), value: sum(live) },
    { format: whole, hint: `${signing.length} to sign`, label: "Signing", tone: "muted", trend: weekly(signing, data.today, (r) => r.start, (r) => r.monthly), value: sum(signing) },
    { format: whole, hint: `${renewing.length} in 90 days`, label: "Renewing", tone: renewing.length ? "warning" : "muted", value: sum(renewing) },
    { format: whole, hint: `${ending.length} gave notice`, label: "Ending", tone: ending.length ? "negative" : "muted", value: sum(ending) },
  ];

  const peek = React.useCallback((row: ContractRow) => <ContractPeek money={money} row={row} today={data.today} />, [money, data.today]);
  const summary = (inView: readonly ContractRow[]) => {
    const month = inView.reduce((n, r) => n + r.monthly, 0);
    return `${money.format(month)} a month · ${money.format(month * 12)} a year`;
  };

  const sheetSize = usePeekSize("contracts");
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 p-3">
      <KpiStrip items={kpis} />
      <DataView
        {...sheetSize}
        {...kept}
        bulkActions={bulk}
        card={["client", "monthly", "renews"]}
        className="min-h-[28rem] flex-1 rounded-xl"
        columns={columns}
        defaultSort={[{ dir: "desc", id: "number" }]}
        empty={
          <Empty className="h-full">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ScrollTextIcon />
              </EmptyMedia>
              <EmptyTitle>No contracts yet</EmptyTitle>
            </EmptyHeader>
            <EmptyContent>
              <Button onClick={() => router.push(newContractHref())} size="sm" variant="outline">
                <PlusIcon className="size-3.5" /> New contract <Kbd className="max-sm:hidden">N</Kbd>
              </Button>
            </EmptyContent>
          </Empty>
        }
        exportName="contracts"
        getId={(r) => r.id}
        list={{ meta: ["status", "monthly"], secondary: ["client", "plan", "location"] }}
        noun={NOUN}
        onMove={move}
        onOpen={(row) => router.push(contractHref(row.id))}
        peek={peek}
        quickFilter="status"
        rows={rows}
        summary={summary}
      />
      <OwnerDialog onClose={closeOwner} onPick={pickedOwner} request={owner} staff={data.staff} />
    </div>
  );
}

const sum = (list: readonly ContractRow[]) => list.reduce((n, r) => n + r.monthly, 0);

/** Weekly additions as a running total that ends on today's figure. */
function cumulative(added: number[], now: number) {
  const total = added.reduce((n, v) => n + v, 0);
  let run = now - total;
  return added.map((v) => (run += v));
}
