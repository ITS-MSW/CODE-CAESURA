"use client";

import Link from "next/link";
import type * as React from "react";
import { Button } from "@/components/base/button";
import { GradientAvatar } from "@/components/base/gradient-avatar";
import { BuildingIcon, CalendarClockIcon, MailIcon, ReceiptIcon } from "@/components/base/icons";
import { StatusDot, StatusPill, type StatusTone } from "@/components/base/status-pill";
import { type DataViewColumn, DataViewHighlight } from "@/components/blocks/data-view";
import { cn } from "@/lib/utils";
import { clientHref, newQuoteHref } from "./links";
import { LEAD_STAGES, LEAD_TEMPERATURES, type LeadQuote, type LeadRow, type LeadSource, type LeadStage, type LeadTemperature } from "./types";

export const STAGE_LABEL: Record<LeadStage, string> = { contacted: "Contacted", lost: "Lost", new: "New", proposal: "Proposal", tour: "Tour booked", won: "Won" };
const STAGE_TONE: Record<LeadStage, StatusTone> = { contacted: "blue", lost: "red", new: "gray", proposal: "violet", tour: "teal", won: "green" };
/** The odds of signing at each stage, for the weighted total. */
export const STAGE_ODDS: Record<LeadStage, number> = { contacted: 0.2, lost: 0, new: 0.1, proposal: 0.6, tour: 0.35, won: 1 };
export const STAGE_LABELS = LEAD_STAGES.map((s) => STAGE_LABEL[s]);
/** The stage a board lane or a chip names. */
export const stageFrom = (label: string) => LEAD_STAGES.find((s) => STAGE_LABEL[s] === label);

const TEMP_TONE: Record<LeadTemperature, StatusTone> = { Cold: "blue", Hot: "orange", Warm: "amber" };
const SOURCE_LABEL: Record<LeadSource, string> = { broker: "Broker", event: "Event", partner: "Partner", phone: "Phone", referral: "Referral", website: "Website", "walk-in": "Walk-in" };
const SOURCES = Object.values(SOURCE_LABEL);
const QUOTE_LABEL: Record<LeadQuote["status"], string> = { accepted: "Accepted", declined: "Declined", draft: "Draft", expired: "Expired", sent: "Sent", viewed: "Viewed" };
const QUOTE_TONE: Record<LeadQuote["status"], StatusTone> = { accepted: "green", declined: "red", draft: "gray", expired: "gray", sent: "blue", viewed: "violet" };

const DAY = 86_400_000;
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);
const shortDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const fullDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC", year: "numeric" });
const count = new Intl.NumberFormat("en");
const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

export function StagePill({ stage, variant }: { stage: LeadStage; variant?: "outline" }) {
  return (
    <StatusPill tone={STAGE_TONE[stage]} variant={variant}>
      {STAGE_LABEL[stage]}
    </StatusPill>
  );
}

function Temperature({ row }: { row: Pick<LeadRow, "temperature" | "score"> }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <StatusDot tone={TEMP_TONE[row.temperature]} />
      <span>{row.temperature}</span>
      <span className="text-muted-foreground text-xs tabular-nums">{row.score}</span>
    </span>
  );
}

/** A due date against today: late in red, today and tomorrow in amber. */
function Due({ due, today, className }: { due: string; today: string; className?: string }) {
  const d = daysBetween(today, due);
  const tone = d < 0 ? "text-destructive-foreground" : d <= 1 ? "text-warning-foreground" : "text-muted-foreground";
  return <span className={cn("shrink-0 tabular-nums", tone, className)}>{d < 0 ? `${-d}d late` : d === 0 ? "Today" : d === 1 ? "Tomorrow" : shortDate(due)}</span>;
}

function NextStep({ row, today }: { row: LeadRow; today: string }) {
  if (!row.next) return <span className="text-muted-foreground/60">—</span>;
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span className="min-w-0 truncate" title={row.next.text}>
        {row.next.text}
      </span>
      <Due className="text-xs" due={row.next.due} today={today} />
    </span>
  );
}

/** The list's columns. The first is the lead, always shown. */
export function leadColumns({ today, money, locations, staff, stages }: { today: string; money: Intl.NumberFormat; locations: string[]; staff: string[]; stages: readonly string[] }): DataViewColumn<LeadRow>[] {
  return [
    {
      id: "name",
      label: "Lead",
      render: (l, { query }) => (
        <span className="flex min-w-0 items-center gap-2">
          <GradientAvatar className="shrink-0" name={l.logo} shape={l.kind === "company" ? "square" : undefined} size="sm" />
          <span className="truncate">
            <DataViewHighlight query={query} text={l.name} />
          </span>
        </span>
      ),
      value: (l) => l.name,
      width: 220,
    },
    {
      filter: "select",
      group: true,
      id: "stage",
      label: "Stage",
      options: stages,
      render: (l) => <StagePill stage={l.stage} />,
      renderValue: (v) => {
        const s = stageFrom(v);
        return s ? <StagePill stage={s} /> : v;
      },
      sort: (a, b) => LEAD_STAGES.indexOf(a.stage) - LEAD_STAGES.indexOf(b.stage),
      value: (l) => STAGE_LABEL[l.stage],
    },
    {
      filter: "select",
      group: true,
      id: "temperature",
      label: "Heat",
      options: LEAD_TEMPERATURES,
      render: (l) => <Temperature row={l} />,
      renderValue: (v) => (
        <span className="inline-flex items-center gap-1.5">
          <StatusDot tone={TEMP_TONE[v as LeadTemperature] ?? "gray"} />
          {v}
        </span>
      ),
      // Hottest first when sorted down.
      sort: (a, b) => a.score - b.score,
      value: (l) => l.temperature,
    },
    { filter: "range", format: (v) => money.format(Number(v)), id: "value", label: "Value", type: "number", value: (l) => l.value },
    {
      filter: "select",
      group: true,
      id: "owner",
      label: "Owner",
      options: staff,
      render: (l) => (
        <span className="flex min-w-0 items-center gap-1.5">
          <GradientAvatar className="shrink-0" name={l.owner} size="xs" />
          <span className="truncate text-muted-foreground">{l.owner.split(" ")[0]}</span>
        </span>
      ),
      renderValue: (v) => (
        <span className="flex min-w-0 items-center gap-1.5">
          <GradientAvatar className="shrink-0" name={v} size="xs" />
          <span className="truncate">{v}</span>
        </span>
      ),
      value: (l) => l.owner,
    },
    {
      csv: (l) => (l.next ? `${l.next.text} (${l.next.due})` : ""),
      filter: "range",
      format: (v) => fullDate(String(v)),
      id: "next",
      label: "Next step",
      render: (l) => <NextStep row={l} today={today} />,
      type: "date",
      value: (l) => l.next?.due ?? null,
      width: 220,
    },
    { filter: "range", format: (v) => count.format(Number(v)), id: "team", label: "Team", type: "number", value: (l) => l.teamSize },
    {
      filter: "range",
      format: (v) => fullDate(String(v)),
      id: "moveIn",
      label: "Move-in",
      render: (l) => (l.moveIn ? <span className="text-muted-foreground tabular-nums">{shortDate(l.moveIn)}</span> : <span className="text-muted-foreground/60">—</span>),
      type: "date",
      value: (l) => l.moveIn,
    },
    { filter: "select", group: true, id: "location", label: "Location", options: locations, value: (l) => l.locations },
    { filter: "select", group: true, id: "source", label: "Source", options: SOURCES, value: (l) => SOURCE_LABEL[l.source] },
    {
      csv: (l) => (l.quote ? `${l.quote.number} ${QUOTE_LABEL[l.quote.status]}` : ""),
      filter: "select",
      id: "quote",
      label: "Quote",
      options: Object.values(QUOTE_LABEL),
      render: (l) =>
        l.quote ? (
          <StatusPill tone={QUOTE_TONE[l.quote.status]} variant="outline">
            {QUOTE_LABEL[l.quote.status]}
          </StatusPill>
        ) : (
          <span className="text-muted-foreground/60">—</span>
        ),
      value: (l) => (l.quote ? QUOTE_LABEL[l.quote.status] : null),
    },
    {
      filter: "range",
      format: (v) => fullDate(String(v)),
      id: "touched",
      label: "Last touch",
      render: (l) => {
        if (!l.touched) return <span className="text-muted-foreground/60">—</span>;
        const d = daysBetween(l.touched, today);
        return <span className={cn("tabular-nums", d > 14 ? "text-warning-foreground" : "text-muted-foreground")}>{d <= 0 ? "Today" : `${d}d ago`}</span>;
      },
      type: "date",
      value: (l) => l.touched,
    },
    { filter: "range", format: (v) => fullDate(String(v)), hidden: true, id: "created", label: "Came in", type: "date", value: (l) => l.created },
    {
      filter: "select",
      hidden: true,
      id: "tags",
      label: "Tags",
      render: (l) => (
        <span className="flex min-w-0 gap-1 overflow-hidden">
          {l.tags.slice(0, 2).map((t) => (
            <span className="min-w-0 max-w-28 truncate rounded-md bg-muted px-1.5 py-0.5 text-xs" key={t} title={t}>
              {t}
            </span>
          ))}
          {l.tags.length > 2 && <span className="shrink-0 text-muted-foreground text-xs tabular-nums">+{l.tags.length - 2}</span>}
        </span>
      ),
      value: (l) => l.tags,
      width: 160,
    },
    { csv: (l) => (l.contact.name ? `${l.contact.name} <${l.contact.email}>` : l.contact.email), hidden: true, id: "contact", label: "Contact", value: (l) => l.contact.name },
  ];
}

/** What the peek shows about one lead: heat, the numbers, the next step and the quickest moves. */
export function LeadPeek({ row: l, today, money }: { row: LeadRow; today: string; money: Intl.NumberFormat }) {
  const inStage = daysBetween(l.since, today);
  return (
    <div className="flex flex-col gap-4 text-sm">
      <div className="flex flex-wrap items-center gap-1.5">
        <StagePill stage={l.stage} />
        <StatusPill tone={TEMP_TONE[l.temperature]} variant="outline">
          {l.temperature} <span className="tabular-nums opacity-70">{l.score}</span>
        </StatusPill>
        <span className="min-w-0 truncate text-muted-foreground text-xs">{SOURCE_LABEL[l.source]}</span>
      </div>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-3.5">
        <Figure label="Value">{money.format(l.value)}</Figure>
        <Figure label="Team">{count.format(l.teamSize)}</Figure>
        <Figure label="Move-in">{l.moveIn ? shortDate(l.moveIn) : "—"}</Figure>
        <Figure label="In stage" tone={inStage > 14 && l.stage !== "won" && l.stage !== "lost" ? "text-warning-foreground" : undefined}>
          {inStage}d
        </Figure>
      </dl>
      {(l.next || l.tour || l.lostReason) && (
        <dl className="flex flex-col gap-2 border-t pt-3">
          {l.next && (
            <div className="flex items-center justify-between gap-3">
              <dt className="min-w-0 truncate" title={l.next.text}>
                {l.next.text}
              </dt>
              <dd>
                <Due className="text-xs" due={l.next.due} today={today} />
              </dd>
            </div>
          )}
          {l.tour && (
            <div className="flex items-center justify-between gap-3">
              <dt className="flex min-w-0 items-center gap-1.5 text-muted-foreground text-xs">
                <CalendarClockIcon className="size-3.5 shrink-0" /> <span className="truncate">{l.tour.location}</span>
              </dt>
              <dd className="shrink-0 tabular-nums">
                {shortDate(l.tour.date)} · {hm(l.tour.start)}
              </dd>
            </div>
          )}
          {l.lostReason && (
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground text-xs">Lost</dt>
              <dd className="min-w-0 truncate" title={l.lostReason}>
                {l.lostReason}
              </dd>
            </div>
          )}
        </dl>
      )}
      <dl className="flex flex-col gap-2 border-t pt-3">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted-foreground text-xs">Owner</dt>
          <dd className="flex min-w-0 items-center gap-1.5">
            <GradientAvatar className="shrink-0" name={l.owner} size="xs" />
            <span className="truncate" title={l.owner}>
              {l.owner}
            </span>
          </dd>
        </div>
        {l.contact.name && l.kind === "company" && (
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground text-xs">Contact</dt>
            <dd className="min-w-0 truncate" title={l.contact.email}>
              {l.contact.name}
            </dd>
          </div>
        )}
        {l.quote && (
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground text-xs tabular-nums">{l.quote.number}</dt>
            <dd>
              <StatusPill tone={QUOTE_TONE[l.quote.status]} variant="outline">
                {QUOTE_LABEL[l.quote.status]}
              </StatusPill>
            </dd>
          </div>
        )}
      </dl>
      <div className="flex flex-wrap gap-1.5 border-t pt-3">
        {l.clientId ? (
          <Button render={<Link href={clientHref(l.clientId)} />} size="xs" variant="outline">
            <BuildingIcon className="size-3.5" /> Client
          </Button>
        ) : (
          l.stage !== "lost" && (
            <Button render={<Link href={newQuoteHref(l.id)} />} size="xs" variant="outline">
              <ReceiptIcon className="size-3.5" /> Quote
            </Button>
          )
        )}
        {l.contact.email && (
          <Button aria-label={`Email ${l.contact.name || l.name}`} render={<a href={`mailto:${l.contact.email}`} />} size="icon-xs" variant="ghost">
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
