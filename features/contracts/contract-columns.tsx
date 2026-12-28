"use client";

import Link from "next/link";
import { Button } from "@/components/base/button";
import { GradientAvatar } from "@/components/base/gradient-avatar";
import { ArrowUpRightIcon, BuildingIcon, FileTextIcon, Repeat2Icon } from "@/components/base/icons";
import { StatusPill } from "@/components/base/status-pill";
import { type DataViewColumn, DataViewHighlight } from "@/components/blocks/data-view";
import { cn } from "@/lib/utils";
import { clientHref, contractHref, quoteHref } from "./links";
import { daysUntil, Figure, Row, relDay, shortDate } from "./quote-columns";
import { CONTRACT_LABELS, CONTRACT_STATUS, contractStatusFrom, isLive } from "./status";
import { CONTRACT_STATUSES, type ContractRow, type ContractStatus } from "./types";

const BILLING = { monthly: "Monthly", quarterly: "Quarterly", yearly: "Yearly" } as const;

export function ContractStatusPill({ status }: { status: ContractStatus }) {
  return <StatusPill tone={CONTRACT_STATUS[status].tone}>{CONTRACT_STATUS[status].label}</StatusPill>;
}

/** The day it renews or ends, warmer as it nears. */
function Renews({ row, today }: { row: ContractRow; today: string }) {
  if (row.status === "ended") return <span className="text-muted-foreground tabular-nums">{shortDate(row.endsOn ?? row.renews)}</span>;
  const last = row.endsOn ?? row.renews;
  const d = daysUntil(last, today);
  const warm = isLive(row.status) && (row.endsOn || !row.autoRenew);
  const tone = warm && d <= 14 ? "text-destructive-foreground" : warm && d <= 60 ? "text-warning-foreground" : "text-muted-foreground";
  return (
    <span className={cn("inline-flex items-center gap-1 tabular-nums", tone)}>
      {row.autoRenew && !row.endsOn && <Repeat2Icon aria-label="Renews automatically" className="size-3 opacity-70" />}
      {relDay(last, today)}
    </span>
  );
}

/** Signatures in, as a short bar, for contracts out for signature. */
function Signed({ row }: { row: ContractRow }) {
  if (row.status !== "awaiting" && row.status !== "draft") return <span className="text-muted-foreground/60">—</span>;
  const ratio = row.signed.total ? row.signed.done / row.signed.total : 0;
  return (
    <span className="flex w-20 items-center justify-end gap-2">
      <span aria-hidden className="relative h-1 flex-1 overflow-hidden rounded-full bg-muted">
        <span className="absolute inset-0 origin-left rounded-full bg-primary transition-transform duration-(--duration-base) ease-out" style={{ transform: `scaleX(${ratio})` }} />
      </span>
      <span className="text-muted-foreground text-xs tabular-nums">
        {row.signed.done}/{row.signed.total}
      </span>
    </span>
  );
}

/** The list's columns. The first is the contract's number, always shown. */
export function contractColumns({ today, money, staff, locations }: { today: string; money: Intl.NumberFormat; staff: string[]; locations: string[] }): DataViewColumn<ContractRow>[] {
  return [
    {
      id: "number",
      label: "Contract",
      render: (c, { query }) => (
        <span className="font-mono text-xs tabular-nums">
          <DataViewHighlight query={query} text={c.number} />
        </span>
      ),
      sort: (a, b) => a.number.localeCompare(b.number, "en", { numeric: true }),
      value: (c) => c.number,
      width: 100,
    },
    {
      id: "client",
      label: "Client",
      render: (c, { query }) => (
        <span className="flex min-w-0 items-center gap-2">
          <GradientAvatar className="shrink-0" name={c.logo || c.client} shape="square" size="sm" />
          <span className="truncate">
            <DataViewHighlight query={query} text={c.client} />
          </span>
        </span>
      ),
      value: (c) => c.client,
      width: 200,
    },
    {
      filter: "select",
      group: true,
      id: "status",
      label: "Status",
      options: CONTRACT_LABELS,
      render: (c) => <ContractStatusPill status={c.status} />,
      renderValue: (v) => {
        const s = contractStatusFrom(v);
        return s ? <ContractStatusPill status={s} /> : v;
      },
      sort: (a, b) => CONTRACT_STATUSES.indexOf(a.status) - CONTRACT_STATUSES.indexOf(b.status),
      value: (c) => CONTRACT_STATUS[c.status].label,
    },
    { filter: "select", group: true, id: "plan", label: "Plan", value: (c) => c.plan },
    { filter: "select", group: true, id: "location", label: "Location", options: locations, value: (c) => c.location },
    {
      filter: "select",
      group: true,
      id: "owner",
      label: "Owner",
      options: staff,
      render: (c) => (
        <span className="flex min-w-0 items-center gap-1.5">
          <GradientAvatar className="shrink-0" name={c.owner} size="xs" />
          <span className="truncate text-muted-foreground">{c.owner.split(" ")[0]}</span>
        </span>
      ),
      renderValue: (v) => (
        <span className="flex min-w-0 items-center gap-1.5">
          <GradientAvatar className="shrink-0" name={v} size="xs" />
          <span className="truncate">{v}</span>
        </span>
      ),
      value: (c) => c.owner,
    },
    { filter: "range", id: "seats", label: "Seats", type: "number", value: (c) => c.seats },
    { filter: "range", format: (v) => money.format(Number(v)), id: "monthly", label: "A month", type: "number", value: (c) => c.monthly },
    { filter: "select", group: true, hidden: true, id: "billing", label: "Billing", options: Object.values(BILLING), value: (c) => BILLING[c.billing] },
    { filter: "range", format: (v) => shortDate(String(v)), hidden: true, id: "start", label: "Start", type: "date", value: (c) => c.start },
    { filter: "range", format: (v) => shortDate(String(v)), id: "renews", label: "Renewal", render: (c) => <Renews row={c} today={today} />, type: "date", value: (c) => c.endsOn ?? c.renews },
    { csv: (c) => `${c.signed.done}/${c.signed.total}`, id: "signed", label: "Signed", render: (c) => <Signed row={c} />, sort: (a, b) => a.signed.done / Math.max(1, a.signed.total) - b.signed.done / Math.max(1, b.signed.total), value: (c) => c.signed.done, width: 110 },
    { filter: "select", hidden: true, id: "autoRenew", label: "Auto-renew", value: (c) => c.autoRenew },
    { hidden: true, id: "name", label: "Name", value: (c) => c.name },
    { hidden: true, id: "signer", label: "Signer", value: (c) => c.signer },
  ];
}

/** What the peek shows about one contract: the money, its dates, who owns and signs it. */
export function ContractPeek({ row: c, today, money }: { row: ContractRow; today: string; money: Intl.NumberFormat }) {
  const last = c.endsOn ?? c.renews;
  const d = daysUntil(last, today);
  return (
    <div className="flex flex-col gap-4 text-sm">
      <div className="flex flex-wrap items-center gap-1.5">
        <ContractStatusPill status={c.status} />
        <span className="min-w-0 truncate text-muted-foreground text-xs">{c.name}</span>
      </div>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-3.5">
        <Figure label="A month">{money.format(c.monthly)}</Figure>
        <Figure label="Term">{money.format(c.monthly * c.termMonths)}</Figure>
        <Figure label="Seats">{c.seats}</Figure>
        <Figure label={c.endsOn ? "Ends" : c.status === "ended" ? "Ended" : "Renews"} tone={isLive(c.status) && (c.endsOn || !c.autoRenew) && d <= 60 ? (d <= 14 ? "text-destructive-foreground" : "text-warning-foreground") : undefined}>
          {relDay(last, today)}
          {c.autoRenew && !c.endsOn && c.status !== "ended" && <span className="ms-1.5 font-normal text-muted-foreground text-xs">auto</span>}
        </Figure>
      </dl>
      {(c.status === "awaiting" || c.status === "draft") && (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Signed</span>
            <span className="tabular-nums">
              {c.signed.done}/{c.signed.total}
            </span>
          </div>
          <div aria-hidden className="flex gap-1">
            {Array.from({ length: Math.max(1, c.signed.total) }, (_, i) => ({ id: `sig-${i + 1}`, in: i < c.signed.done })).map((mark) => (
              <span className={cn("h-1 flex-1 rounded-full", mark.in ? "bg-primary" : "bg-muted")} key={mark.id} />
            ))}
          </div>
        </div>
      )}
      <dl className="flex flex-col gap-2 border-t pt-3">
        <Row label="Owner">
          <GradientAvatar className="shrink-0" name={c.owner} size="xs" />
          <span className="truncate">{c.owner}</span>
        </Row>
        <Row label="Signer">
          <span className="truncate">{c.signer}</span>
        </Row>
        <Row label="Billing">
          <span className="truncate">{BILLING[c.billing]}</span>
        </Row>
      </dl>
      <div className="flex flex-wrap gap-1.5 border-t pt-3">
        <Button render={<Link href={contractHref(c.id)} />} size="xs" variant="outline">
          <ArrowUpRightIcon className="size-3.5" /> Open
        </Button>
        {c.quoteId && (
          <Button render={<Link href={quoteHref(c.quoteId)} />} size="xs" variant="outline">
            <FileTextIcon className="size-3.5" /> Quote
          </Button>
        )}
        <Button aria-label={`${c.client} in Clients`} render={<Link href={clientHref(c.clientId)} />} size="icon-xs" variant="ghost">
          <BuildingIcon className="size-3.5" />
        </Button>
      </div>
    </div>
  );
}
