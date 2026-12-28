"use client";

import Link from "next/link";
import type * as React from "react";
import { Button } from "@/components/base/button";
import { GradientAvatar } from "@/components/base/gradient-avatar";
import { ArrowUpRightIcon, BuildingIcon, ScrollTextIcon } from "@/components/base/icons";
import { StatusPill } from "@/components/base/status-pill";
import { type DataViewColumn, DataViewHighlight } from "@/components/blocks/data-view";
import { cn } from "@/lib/utils";
import { clientHref, contractHref, newContractHref, quoteHref } from "./links";
import { isOpen, QUOTE_LABELS, QUOTE_STATUS, quoteStatusFrom } from "./status";
import { QUOTE_STATUSES, type QuoteRow, type QuoteStatus } from "./types";

const DAY = 86_400_000;
export const daysUntil = (iso: string, today: string) => Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY);
export const shortDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC", year: "numeric" });
/** A day said the short way: Today, in 5d, 3d ago, or the date past two months. */
export const relDay = (iso: string, today: string) => {
  const d = daysUntil(iso, today);
  if (d === 0) return "Today";
  if (Math.abs(d) > 60) return shortDate(iso);
  return d > 0 ? `in ${d}d` : `${-d}d ago`;
};

export function QuoteStatusPill({ status }: { status: QuoteStatus }) {
  return <StatusPill tone={QUOTE_STATUS[status].tone}>{QUOTE_STATUS[status].label}</StatusPill>;
}

function Expires({ row, today }: { row: QuoteRow; today: string }) {
  if (!isOpen(row.status) && row.status !== "draft") return <span className="text-muted-foreground/60">—</span>;
  const d = daysUntil(row.expires, today);
  const tone = row.status === "draft" ? "text-muted-foreground" : d <= 3 ? "text-destructive-foreground" : d <= 7 ? "text-warning-foreground" : "text-muted-foreground";
  return <span className={cn("tabular-nums", tone)}>{relDay(row.expires, today)}</span>;
}

/** The list's columns. The first is the quote's number, always shown. */
export function quoteColumns({ today, money, staff, locations }: { today: string; money: Intl.NumberFormat; staff: string[]; locations: string[] }): DataViewColumn<QuoteRow>[] {
  return [
    {
      id: "number",
      label: "Quote",
      render: (q, { query }) => (
        <span className="flex min-w-0 items-center gap-2">
          <span className="font-mono text-xs tabular-nums">
            <DataViewHighlight query={query} text={q.number} />
          </span>
          {q.version > 1 && <span className="text-muted-foreground text-xs tabular-nums">v{q.version}</span>}
        </span>
      ),
      sort: (a, b) => a.number.localeCompare(b.number, "en", { numeric: true }),
      value: (q) => q.number,
      width: 110,
    },
    {
      id: "customer",
      label: "Client",
      render: (q, { query }) =>
        q.customer ? (
          <span className="flex min-w-0 items-center gap-2">
            <GradientAvatar className="shrink-0" name={q.logo || q.customer} shape="square" size="sm" />
            <span className="truncate">
              <DataViewHighlight query={query} text={q.customer} />
            </span>
          </span>
        ) : (
          <span className="text-muted-foreground/60">—</span>
        ),
      value: (q) => q.customer,
      width: 200,
    },
    {
      filter: "select",
      group: true,
      id: "status",
      label: "Status",
      options: QUOTE_LABELS,
      render: (q) => <QuoteStatusPill status={q.status} />,
      renderValue: (v) => {
        const s = quoteStatusFrom(v);
        return s ? <QuoteStatusPill status={s} /> : v;
      },
      sort: (a, b) => QUOTE_STATUSES.indexOf(a.status) - QUOTE_STATUSES.indexOf(b.status),
      value: (q) => QUOTE_STATUS[q.status].label,
    },
    { filter: "range", format: (v) => money.format(Number(v)), id: "monthly", label: "A month", type: "number", value: (q) => q.monthly },
    { filter: "range", id: "seats", label: "Seats", type: "number", value: (q) => q.seats },
    { filter: "select", group: true, id: "plan", label: "Plan", value: (q) => q.plan },
    {
      filter: "select",
      group: true,
      id: "owner",
      label: "Owner",
      options: staff,
      render: (q) => (
        <span className="flex min-w-0 items-center gap-1.5">
          <GradientAvatar className="shrink-0" name={q.owner} size="xs" />
          <span className="truncate text-muted-foreground">{q.owner.split(" ")[0]}</span>
        </span>
      ),
      renderValue: (v) => (
        <span className="flex min-w-0 items-center gap-1.5">
          <GradientAvatar className="shrink-0" name={v} size="xs" />
          <span className="truncate">{v}</span>
        </span>
      ),
      value: (q) => q.owner,
    },
    { filter: "select", group: true, hidden: true, id: "location", label: "Location", options: locations, value: (q) => q.location },
    { filter: "range", format: (v) => shortDate(String(v)), id: "sent", label: "Sent", render: (q) => (q.sent ? <span className="text-muted-foreground tabular-nums">{relDay(q.sent, today)}</span> : <span className="text-muted-foreground/60">—</span>), type: "date", value: (q) => q.sent },
    { filter: "range", format: (v) => shortDate(String(v)), id: "expires", label: "Expires", render: (q) => <Expires row={q} today={today} />, type: "date", value: (q) => q.expires },
    { filter: "range", format: (v) => shortDate(String(v)), hidden: true, id: "created", label: "Written", type: "date", value: (q) => q.created },
    { hidden: true, id: "contact", label: "Contact", value: (q) => q.contact },
  ];
}

/** What the peek shows about one quote: the figures, who it's for and what comes next. */
export function QuotePeek({ row: q, today, money }: { row: QuoteRow; today: string; money: Intl.NumberFormat }) {
  const left = daysUntil(q.expires, today);
  return (
    <div className="flex flex-col gap-4 text-sm">
      <div className="flex flex-wrap items-center gap-1.5">
        <QuoteStatusPill status={q.status} />
        <span className="min-w-0 truncate text-muted-foreground text-xs">
          {[q.plan, q.location, q.version > 1 && `v${q.version}`].filter(Boolean).join(" · ")}
        </span>
      </div>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-3.5">
        <Figure label="A month">{money.format(q.monthly)}</Figure>
        <Figure label="A year">{money.format(q.monthly * 12)}</Figure>
        <Figure label="Seats">{q.seats}</Figure>
        {q.decided ? (
          <Figure label={q.status === "accepted" ? "Accepted" : "Declined"}>{relDay(q.decided, today)}</Figure>
        ) : (
          <Figure label="Expires" tone={isOpen(q.status) && left <= 3 ? "text-destructive-foreground" : isOpen(q.status) && left <= 7 ? "text-warning-foreground" : undefined}>
            {relDay(q.expires, today)}
          </Figure>
        )}
      </dl>
      <dl className="flex flex-col gap-2 border-t pt-3">
        <Row label="Owner">
          <GradientAvatar className="shrink-0" name={q.owner} size="xs" />
          <span className="truncate">{q.owner}</span>
        </Row>
        {q.contact && (
          <Row label="Contact">
            <span className="truncate">{q.contact}</span>
          </Row>
        )}
      </dl>
      <div className="flex flex-wrap gap-1.5 border-t pt-3">
        <Button render={<Link href={quoteHref(q.id)} />} size="xs" variant="outline">
          <ArrowUpRightIcon className="size-3.5" /> Open
        </Button>
        {q.status === "accepted" &&
          (q.contractId ? (
            <Button render={<Link href={contractHref(q.contractId)} />} size="xs" variant="outline">
              <ScrollTextIcon className="size-3.5" /> Contract
            </Button>
          ) : (
            <Button render={<Link href={newContractHref({ quote: q.id })} />} size="xs" variant="outline">
              <ScrollTextIcon className="size-3.5" /> Make contract
            </Button>
          ))}
        {q.clientId && (
          <Button aria-label={`${q.customer} in Clients`} render={<Link href={clientHref(q.clientId)} />} size="icon-xs" variant="ghost">
            <BuildingIcon className="size-3.5" />
          </Button>
        )}
      </div>
    </div>
  );
}

export function Figure({ label, tone, children }: { label: string; tone?: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className={cn("mt-0.5 font-semibold text-base tabular-nums", tone)}>{children}</dd>
    </div>
  );
}

export function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="flex min-w-0 items-center gap-1.5">{children}</dd>
    </div>
  );
}
