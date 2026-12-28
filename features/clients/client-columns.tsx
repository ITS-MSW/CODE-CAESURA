"use client";

import Link from "next/link";
import type * as React from "react";
import { Button } from "@/components/base/button";
import { GradientAvatar } from "@/components/base/gradient-avatar";
import { CalendarDaysIcon, MailIcon, ReceiptIcon } from "@/components/base/icons";
import { StatusPill, type StatusTone } from "@/components/base/status-pill";
import { type DataViewColumn, DataViewHighlight } from "@/components/blocks/data-view";
import { cn } from "@/lib/utils";
import { bookingHref, invoiceHref } from "./links";
import { CLIENT_HEALTH, CLIENT_STATUSES, type ClientHealth, type ClientRow, type ClientStatus } from "./types";

export const HEALTH_LABEL: Record<ClientHealth, string> = { "at-risk": "At risk", healthy: "Healthy", watch: "Watch" };
const HEALTH_TONE: Record<ClientHealth, StatusTone> = { "at-risk": "red", healthy: "green", watch: "amber" };
const STATUS_TONE: Record<ClientStatus, StatusTone> = { Active: "green", Ending: "red", Onboarding: "blue", Paused: "gray", Renewing: "orange" };
export const HEALTH_LABELS = CLIENT_HEALTH.map((h) => HEALTH_LABEL[h]);
/** The health a board lane or filter chip names. */
export const healthFrom = (label: string) => CLIENT_HEALTH.find((h) => HEALTH_LABEL[h] === label);

const DAY = 86_400_000;
const daysUntil = (iso: string, today: string) => Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY);
const shortDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC", year: "numeric" });

export function HealthPill({ health }: { health: ClientHealth }) {
  return <StatusPill tone={HEALTH_TONE[health]}>{HEALTH_LABEL[health]}</StatusPill>;
}

function Renews({ row, today }: { row: ClientRow; today: string }) {
  const d = daysUntil(row.renews, today);
  const tone = d < 0 || d <= 14 ? "text-destructive-foreground" : d <= 45 ? "text-warning-foreground" : "text-muted-foreground";
  return <span className={cn("tabular-nums", tone)}>{d < 0 ? `${-d}d ago` : d === 0 ? "Today" : d <= 60 ? `in ${d}d` : shortDate(row.renews)}</span>;
}

function Seats({ seats }: { seats: ClientRow["seats"] }) {
  const ratio = seats.total ? seats.used / seats.total : 0;
  return (
    <span className="flex w-24 items-center justify-end gap-2">
      <span aria-hidden className="relative h-1 flex-1 overflow-hidden rounded-full bg-muted">
        <span className={cn("absolute inset-y-0 left-0 rounded-full", ratio >= 1 ? "bg-warning" : ratio < 0.6 ? "bg-destructive/70" : "bg-foreground/50")} style={{ width: `${Math.min(100, ratio * 100)}%` }} />
      </span>
      <span className="text-muted-foreground text-xs tabular-nums">
        {seats.used}/{seats.total}
      </span>
    </span>
  );
}

/** The list's columns. The first is the company, always shown. */
export function clientColumns({ today, money, locations, staff }: { today: string; money: Intl.NumberFormat; locations: string[]; staff: string[] }): DataViewColumn<ClientRow>[] {
  return [
    {
      id: "name",
      label: "Company",
      render: (c, { query }) => (
        <span className="flex min-w-0 items-center gap-2">
          <GradientAvatar className="shrink-0" name={c.logo} shape="square" size="sm" />
          <span className="truncate">
            <DataViewHighlight query={query} text={c.name} />
          </span>
        </span>
      ),
      value: (c) => c.name,
      width: 220,
    },
    {
      filter: "select",
      group: true,
      id: "health",
      label: "Health",
      options: HEALTH_LABELS,
      render: (c) => <HealthPill health={c.health} />,
      renderValue: (v) => {
        const h = healthFrom(v);
        return h ? <HealthPill health={h} /> : v;
      },
      // Worst first when sorted up: at risk, watch, healthy.
      sort: (a, b) => CLIENT_HEALTH.indexOf(b.health) - CLIENT_HEALTH.indexOf(a.health),
      value: (c) => HEALTH_LABEL[c.health],
    },
    {
      filter: "select",
      group: true,
      id: "status",
      label: "Status",
      options: CLIENT_STATUSES,
      render: (c) => <span className="text-muted-foreground">{c.status}</span>,
      renderValue: (v) => <StatusPill tone={STATUS_TONE[v as ClientStatus] ?? "gray"}>{v}</StatusPill>,
      sort: (a, b) => CLIENT_STATUSES.indexOf(a.status) - CLIENT_STATUSES.indexOf(b.status),
      value: (c) => c.status,
    },
    { filter: "select", group: true, id: "location", label: "Location", options: locations, value: (c) => c.location },
    { filter: "select", id: "plan", label: "Plan", value: (c) => c.plan },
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
    { csv: (c) => `${c.seats.used}/${c.seats.total}`, filter: "range", id: "seats", label: "Seats", render: (c) => <Seats seats={c.seats} />, type: "number", value: (c) => c.seats.total, width: 120 },
    { filter: "range", format: (v) => money.format(Number(v)), id: "mrr", label: "MRR", type: "number", value: (c) => c.mrr },
    {
      filter: "range",
      format: (v) => money.format(Number(v)),
      id: "outstanding",
      label: "Outstanding",
      render: (c) => (c.outstanding ? <span className={cn("tabular-nums", c.late && "text-destructive-foreground")}>{money.format(c.outstanding)}</span> : <span className="text-muted-foreground/60">—</span>),
      type: "number",
      value: (c) => c.outstanding,
    },
    { filter: "range", format: (v) => shortDate(String(v)), id: "renews", label: "Renewal", render: (c) => <Renews row={c} today={today} />, type: "date", value: (c) => c.renews },
    {
      filter: "select",
      id: "tags",
      label: "Tags",
      render: (c) => (
        <span className="flex min-w-0 gap-1 overflow-hidden">
          {c.tags.slice(0, 2).map((t) => (
            <span className="min-w-0 max-w-28 truncate rounded-md bg-muted px-1.5 py-0.5 text-xs" key={t} title={t}>
              {t}
            </span>
          ))}
          {c.tags.length > 2 && <span className="shrink-0 text-muted-foreground text-xs tabular-nums">+{c.tags.length - 2}</span>}
        </span>
      ),
      value: (c) => c.tags,
      width: 160,
    },
    { hidden: true, id: "contact", label: "Contact", value: (c) => c.contact?.name, csv: (c) => (c.contact ? `${c.contact.name} <${c.contact.email}>` : "") },
  ];
}

/** What the peek shows about one client: the numbers, who owns and signs it, and the next steps. */
export function ClientPeek({ row: c, today, money }: { row: ClientRow; today: string; money: Intl.NumberFormat }) {
  const days = daysUntil(c.renews, today);
  return (
    <div className="flex flex-col gap-4 text-sm">
      <div className="flex flex-wrap items-center gap-1.5">
        <HealthPill health={c.health} />
        <StatusPill tone={STATUS_TONE[c.status]} variant="outline">
          {c.status}
        </StatusPill>
        <span className="min-w-0 truncate text-muted-foreground text-xs">
          {c.plan} · {c.location}
        </span>
      </div>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-3.5">
        <Figure label="MRR">{money.format(c.mrr)}</Figure>
        <Figure label="Outstanding" tone={c.late ? "text-destructive-foreground" : undefined}>
          {money.format(c.outstanding)}
          {c.late > 0 && <span className="ms-1.5 font-normal text-xs">{c.late} late</span>}
        </Figure>
        <Figure label="Seats">
          {c.seats.used}
          <span className="font-normal text-muted-foreground">/{c.seats.total}</span>
        </Figure>
        <Figure label="Renewal" tone={days <= 14 ? "text-destructive-foreground" : days <= 45 ? "text-warning-foreground" : undefined}>
          {days < 0 ? "Overdue" : days <= 60 ? `${days}d` : shortDate(c.renews).replace(/ \d{4}$/, "")}
          {c.autoRenew && <span className="ms-1.5 font-normal text-muted-foreground text-xs">auto</span>}
        </Figure>
      </dl>
      <dl className="flex flex-col gap-2 border-t pt-3">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted-foreground text-xs">Owner</dt>
          <dd className="flex min-w-0 items-center gap-1.5">
            <GradientAvatar className="shrink-0" name={c.owner} size="xs" />
            <span className="truncate" title={c.owner}>
              {c.owner}
            </span>
          </dd>
        </div>
        {c.contact && (
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground text-xs">Contact</dt>
            <dd className="min-w-0 truncate" title={c.contact.email}>
              {c.contact.name}
            </dd>
          </div>
        )}
      </dl>
      {c.tags.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {c.tags.map((t) => (
            <span className="max-w-full truncate rounded-md bg-muted px-1.5 py-0.5 text-xs" key={t} title={t}>
              {t}
            </span>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-1.5 border-t pt-3">
        <Button render={<Link href={invoiceHref(c.name)} />} size="xs" variant="outline">
          <ReceiptIcon className="size-3.5" /> Invoice
        </Button>
        <Button render={<Link href={bookingHref(c.name)} />} size="xs" variant="outline">
          <CalendarDaysIcon className="size-3.5" /> Book
        </Button>
        {c.contact && (
          <Button aria-label={`Email ${c.contact.name}`} render={<a href={`mailto:${c.contact.email}`} />} size="icon-xs" variant="ghost">
            <MailIcon className="size-3.5" />
          </Button>
        )}
      </div>
    </div>
  );
}

function Figure({ label, tone, children }: { label: string; tone?: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className={cn("mt-0.5 font-semibold text-base tabular-nums", tone)}>{children}</dd>
    </div>
  );
}
