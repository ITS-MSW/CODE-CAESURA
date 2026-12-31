"use client";

import Link from "next/link";
import * as React from "react";
import { ContentSwap } from "@/components/base/content-swap";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/base/empty";
import { FilterChips } from "@/components/base/filter-chips";
import { AlarmClockIcon, ArrowRightIcon, CalendarClockIcon, CircleAlertIcon, CircleCheckIcon, PenLineIcon, ShieldAlertIcon, TagIcon } from "@/components/base/icons";
import { statusTone, type StatusTone } from "@/components/base/status-pill";
import { type Kpi, KpiStrip } from "@/components/blocks/kpi-strip";
import { ScreenState } from "@/features/shell/screen-state";
import { useKeys } from "@/lib/use-keys";
import { useResource } from "@/lib/use-resource";
import { cn } from "@/lib/utils";
import { type AttentionItem, financeService, type OverviewData } from "./service";

type Kind = AttentionItem["kind"];

/** Each kind's look, and the view that holds all of them. */
const KINDS: Record<Kind, { label: string; Icon: typeof TagIcon; tone: StatusTone; all: string }> = {
  dispute: { Icon: ShieldAlertIcon, all: "/finance?view=payments", label: "Disputes", tone: "orange" },
  draft: { Icon: PenLineIcon, all: "/finance?view=invoices&show=drafts", label: "Drafts", tone: "gray" },
  failed: { Icon: CircleAlertIcon, all: "/finance?view=payments", label: "Failed", tone: "red" },
  overdue: { Icon: AlarmClockIcon, all: "/finance?view=receivables", label: "Overdue", tone: "amber" },
  price: { Icon: TagIcon, all: "/finance?view=prices", label: "Prices", tone: "violet" },
  scheduled: { Icon: CalendarClockIcon, all: "/finance?view=invoices&show=scheduled", label: "Going out", tone: "blue" },
};
/** Rows of one kind before the rest fold into a link to their view. */
const PER_KIND = 5;
/** What waits on someone now, and what happens on its own soon. */
const NOW: Kind[] = ["failed", "dispute", "overdue", "draft"];
const SOON: Kind[] = ["scheduled", "price"];

const load = () => financeService.overview();

/**
 * Finance at a glance: what is owed and late, what came in, recurring
 * revenue, and every record that waits on someone, each one press away.
 * J and K move through the rows, Enter opens one.
 */
export function OverviewView() {
  const resource = useResource(load);
  return <ScreenState resource={resource}>{(data) => <Loaded data={data} />}</ScreenState>;
}

function Loaded({ data }: { data: OverviewData }) {
  const { figures: f, trends, currency } = data;
  const root = React.useRef<HTMLDivElement>(null);
  const money = React.useMemo(() => new Intl.NumberFormat("en-IE", { currency, maximumFractionDigits: 0, style: "currency" }), [currency]);
  const whole: Intl.NumberFormatOptions = { currency, maximumFractionDigits: 0, style: "currency" };
  const change = `${f.mrrChange >= 0 ? "+" : "−"}${Math.abs(f.mrrChange * 100).toFixed(1)}% on last month`;
  const kpis: Kpi[] = [
    { format: whole, hint: `${f.openCount} open`, label: "Outstanding", trend: trends.outstanding, value: f.outstanding },
    { format: whole, hint: f.lateCount ? `Oldest ${f.oldestLate}d late` : "None late", label: "Overdue", tone: f.lateCount ? "negative" : "muted", trend: trends.overdue, value: f.overdue },
    { format: whole, hint: f.collectedCount === 1 ? "1 payment" : `${f.collectedCount} payments`, label: "Collected", tone: "positive", trend: trends.collected, value: f.collected },
    { format: whole, hint: change, label: "Recurring", tone: f.mrrChange >= 0 ? "positive" : "negative", trend: trends.mrr, value: f.mrr },
  ];

  /** J and K walk every row on the page, in reading order. */
  const step = (by: 1 | -1) => {
    const rows = [...(root.current?.querySelectorAll<HTMLElement>("[data-row]") ?? [])];
    const at = rows.indexOf(document.activeElement as HTMLElement);
    rows[at < 0 ? (by === 1 ? 0 : rows.length - 1) : Math.max(0, Math.min(rows.length - 1, at + by))]?.focus();
  };
  useKeys({ j: () => step(1), k: () => step(-1) });

  return (
    <div className="flex flex-col gap-4 p-3" ref={root}>
      <KpiStrip items={kpis} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Queue items={data.attention.filter((i) => NOW.includes(i.kind))} kinds={NOW} money={money} title="Needs you" />
        <Queue items={data.attention.filter((i) => SOON.includes(i.kind))} kinds={SOON} money={money} title="Coming up" />
      </div>
    </div>
  );
}

function Queue({ title, items, kinds, money }: { title: string; items: AttentionItem[]; kinds: Kind[]; money: Intl.NumberFormat }) {
  const [only, setOnly] = React.useState<Kind | null>(null);
  const present = kinds.filter((k) => items.some((i) => i.kind === k));
  const shown = present.filter((k) => !only || k === only).map((kind) => ({ kind, rows: items.filter((i) => i.kind === kind) }));
  const id = React.useId();
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card">
      <header className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-2 border-b px-3 py-2">
        <h2 className="text-balance font-medium text-sm" id={id}>
          {title}
          <span className="ml-1.5 text-muted-foreground tabular-nums">{items.length}</span>
        </h2>
        {present.length > 1 && (
          <FilterChips
            all="All"
            aria-label={`${title}: show`}
            className="scrollbar-none ml-auto min-w-0 flex-nowrap overflow-x-auto overflow-y-hidden"
            onValueChange={setOnly}
            options={present.map((k) => ({ count: items.filter((i) => i.kind === k).length, label: KINDS[k].label, value: k }))}
            value={only}
          />
        )}
      </header>
      {items.length === 0 ? (
        <Empty className="py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CircleCheckIcon />
            </EmptyMedia>
            <EmptyTitle>All clear</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <ContentSwap id={only ?? "all"}>
          <ul aria-label={title} className="flex flex-col p-1.5">
            {shown.flatMap(({ kind, rows }) => [
              ...rows.slice(0, PER_KIND).map((item) => (
                <li key={item.id}>
                  <Row item={item} money={money} />
                </li>
              )),
              ...(rows.length > PER_KIND
                ? [
                    <li key={`${kind}:more`}>
                      <Link
                        className="focus-ring flex items-center gap-3 rounded-lg px-2 py-1.5 text-muted-foreground text-xs transition-colors duration-(--duration-fast) hover:bg-accent/60 hover:text-foreground focus-visible:bg-accent/60"
                        data-row=""
                        href={KINDS[kind].all}
                      >
                        <span className="w-7 shrink-0" />
                        <span className="tabular-nums">+{rows.length - PER_KIND}</span>
                        <span className="sr-only">more {KINDS[kind].label.toLowerCase()}</span>
                        <ArrowRightIcon className="ml-auto size-3.5" />
                      </Link>
                    </li>,
                  ]
                : []),
            ])}
          </ul>
        </ContentSwap>
      )}
    </section>
  );
}

function Row({ item, money }: { item: AttentionItem; money: Intl.NumberFormat }) {
  const { Icon, label, tone } = KINDS[item.kind];
  return (
    <Link
      className="focus-ring flex min-w-0 items-center gap-3 rounded-lg px-2 py-2 text-sm transition-colors duration-(--duration-fast) hover:bg-accent/60 focus-visible:bg-accent/60"
      data-row=""
      href={item.href}
    >
      <span aria-hidden className={cn("flex size-7 shrink-0 items-center justify-center rounded-md bg-(--tone)/10 text-(--tone) dark:bg-(--tone)/16", statusTone[tone])} title={label}>
        <Icon className="size-3.5" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-medium" title={item.title}>
          <span className="sr-only">{label}: </span>
          {item.title}
        </span>
        <span className="truncate text-muted-foreground text-xs" title={item.detail}>
          {item.detail}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end">
        {item.kind !== "price" && <span className="tabular-nums">{money.format(item.amount).replace("-", "−")}</span>}
        <span className={cn("text-muted-foreground text-xs tabular-nums", item.kind === "overdue" && "text-destructive")}>{item.when}</span>
      </span>
    </Link>
  );
}
