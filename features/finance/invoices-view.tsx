"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/base/button";
import { ContentSwap } from "@/components/base/content-swap";
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/base/empty";
import { FilterChips } from "@/components/base/filter-chips";
import { CalendarClockIcon, CopyIcon, EllipsisIcon, EyeIcon, FileTextIcon, PencilIcon, PlusIcon, SearchIcon, SearchXIcon, Trash2Icon } from "@/components/base/icons";
import { Input, InputClear, InputGroup } from "@/components/base/input";
import { Kbd } from "@/components/base/kbd";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/base/menu";
import { StatusPill, type StatusTone } from "@/components/base/status-pill";
import { toast } from "@/components/base/toast";
import { ScreenState } from "@/features/shell/screen-state";
import { cn } from "@/lib/utils";
import { useKeys } from "@/lib/use-keys";
import { useResource } from "@/lib/use-resource";
import { setParam, useSaver } from "@/lib/use-saver";
import { financeService, type InvoiceSummary, type StoredInvoice } from "./service";

type Show = "draft" | "scheduled" | "sent" | "credit";
const SHOWS: { value: Show; label: string }[] = [
  { label: "Drafts", value: "draft" },
  { label: "Scheduled", value: "scheduled" },
  { label: "Sent", value: "sent" },
  { label: "Credit notes", value: "credit" },
];
const isShow = (value: string | null): value is Show => SHOWS.some((s) => s.value === value);
const fits = (show: Show | null) => (k: InvoiceSummary) => !show || (show === "credit" ? k.kind === "credit" : k.status.kind === show);

export const NEW_INVOICE = "/finance/invoices/new";
export const invoicePath = (id: string) => `/finance/invoices/${encodeURIComponent(id)}`;

const load = () => financeService.invoices();
const money = (currency: string, n: number) => new Intl.NumberFormat("en-IE", { currency, minimumFractionDigits: 2, style: "currency" }).format(n).replace("-", "−");
const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto", style: "short" });
const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["minute", 60],
  ["hour", 24],
  ["day", 7],
  ["week", 5],
];
function ago(iso: string, now: number) {
  let n = Math.round((Date.parse(iso) - now) / 60_000);
  if (n > -1) return "Just now";
  for (const [unit, size] of STEPS) {
    if (Math.abs(n) < size) return relative.format(n, unit);
    n = Math.round(n / size);
  }
  return relative.format(n, "month");
}
const goesOut = (day: string, time: string) => `${new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { day: "numeric", month: "short", timeZone: "UTC" })}, ${time}`;

function look(status: InvoiceSummary["status"]): { label: string; tone: StatusTone } {
  if (status.kind === "sent") return status.viewed ? { label: "Viewed", tone: "green" } : { label: "Sent", tone: "blue" };
  if (status.kind === "scheduled") return { label: "Scheduled", tone: "amber" };
  return { label: "Draft", tone: "gray" };
}

/**
 * Every invoice and credit note finance keeps, from first draft to sent:
 * filter by where it stands, find by number or member, open, duplicate or
 * discard a draft with undo. J and K move, Enter opens, / finds.
 */
export function InvoicesView({ show: initialShow }: { show: string | null }) {
  const resource = useResource(load);
  return <ScreenState resource={resource}>{(rows) => <InvoiceList initialShow={isShow(initialShow) ? initialShow : null} reload={resource.reload} rows={rows} />}</ScreenState>;
}

function InvoiceList({ rows: loaded, initialShow, reload }: { rows: InvoiceSummary[]; initialShow: Show | null; reload: () => void }) {
  const router = useRouter();
  const save = useSaver(reload);
  const [rows, setRows] = React.useState(loaded);
  const [show, setShowState] = React.useState(initialShow);
  const [query, setQuery] = React.useState("");
  const [active, setActive] = React.useState<string | null>(null);
  // Read once per render pass for "2h ago"; the list is short-lived enough not to tick.
  const [now] = React.useState(() => Date.now());
  const search = React.useRef<HTMLInputElement>(null);
  const list = React.useRef<HTMLUListElement>(null);

  const setShow = (next: Show | null) => {
    setShowState(next);
    setParam("show", next);
  };
  const words = query.trim().toLowerCase();
  const inShow = rows.filter(fits(show));
  const shown = words ? inShow.filter((k) => `${k.number} ${k.member}`.toLowerCase().includes(words)) : inShow;

  const focusRow = (id: string | undefined) => {
    if (!id) return;
    setActive(id);
    list.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(id)}"]`)?.focus();
  };
  const step = (by: 1 | -1) => {
    const at = shown.findIndex((k) => k.id === active);
    focusRow(shown[at < 0 ? (by === 1 ? 0 : shown.length - 1) : Math.max(0, Math.min(shown.length - 1, at + by))]?.id);
  };

  const duplicate = (row: InvoiceSummary) =>
    save(async () => {
      const copy = await financeService.duplicateInvoice(row.id);
      router.push(invoicePath(copy.id));
    });
  const discard = (row: InvoiceSummary) => {
    if (row.status.kind !== "draft") return;
    const at = shown.findIndex((k) => k.id === row.id);
    setRows((all) => all.filter((k) => k.id !== row.id));
    setActive(shown[at + 1]?.id ?? shown[at - 1]?.id ?? null);
    // The discard hands back the stored draft, so undo puts back exactly what went; the queue keeps them in order.
    let stored: StoredInvoice | undefined;
    save(async () => {
      stored = await financeService.deleteDraft(row.id);
    });
    toast(row.number ? `${row.number} discarded` : "Draft discarded", {
      action: {
        label: "Undo",
        onAction: () => {
          setRows((all) => [...all, row].toSorted((a, b) => b.updated.localeCompare(a.updated)));
          save(async () => {
            if (!stored) throw new Error("That draft can no longer come back");
            await financeService.restoreDraft(stored);
          });
        },
      },
    });
  };

  useKeys({
    "/": () => search.current?.focus(),
    j: () => step(1),
    k: () => step(-1),
  });

  const onRowKey = (e: React.KeyboardEvent, row: InvoiceSummary) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      step(e.key === "ArrowDown" ? 1 : -1);
    } else if ((e.key === "Backspace" || e.key === "Delete") && row.status.kind === "draft") {
      e.preventDefault();
      discard(row);
    } else if (e.key.toLowerCase() === "c" && row.kind === "invoice") {
      e.preventDefault();
      duplicate(row);
    }
  };

  if (!rows.length) {
    return (
      <Empty className="flex-1">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FileTextIcon />
          </EmptyMedia>
          <EmptyTitle>No invoices yet</EmptyTitle>
        </EmptyHeader>
        <EmptyContent>
          <Button render={<Link href={NEW_INVOICE} />} size="sm">
            <PlusIcon className="size-3.5" />
            New invoice
            <Kbd className="bg-primary-foreground/15 text-primary-foreground">N</Kbd>
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b px-3 py-2">
        <FilterChips
          all="All"
          aria-label="Show"
          className="scrollbar-none min-w-0 flex-nowrap overflow-x-auto overflow-y-hidden"
          onValueChange={setShow}
          options={SHOWS.map((s) => ({ ...s, count: rows.filter(fits(s.value)).length }))}
          value={show}
        />
        <InputGroup className="ml-auto w-56 max-sm:w-full">
          <SearchIcon />
          <Input
            aria-label="Find an invoice"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") e.currentTarget.blur();
              else if (e.key === "ArrowDown" || e.key === "Enter") {
                e.preventDefault();
                focusRow(shown[0]?.id);
              }
            }}
            placeholder="Number or member"
            ref={search}
            type="search"
            value={query}
          />
          {query ? <InputClear onClick={() => setQuery("")} /> : <Kbd className="pointer-events-none">/</Kbd>}
        </InputGroup>
      </div>

      {shown.length === 0 ? (
        <Empty className="flex-1">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <SearchXIcon />
            </EmptyMedia>
            <EmptyTitle className="max-w-80 truncate">{words ? `Nothing matches “${query.trim()}”` : `No ${SHOWS.find((s) => s.value === show)?.label.toLowerCase()}`}</EmptyTitle>
          </EmptyHeader>
          <EmptyContent>
            <Button
              onClick={() => {
                setQuery("");
                setShow(null);
              }}
              size="sm"
              variant="outline"
            >
              Show all
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <ContentSwap className="min-h-0 flex-1 overflow-y-auto" id={show ?? "all"}>
          <ul aria-label="Invoices" className="p-1.5" ref={list}>
            {shown.map((row) => {
              const { label, tone } = look(row.status);
              const when = row.status.kind === "scheduled" ? goesOut(row.status.day, row.status.time) : ago(row.updated, now);
              return (
                <li className="group relative flex items-center" key={row.id}>
                  <Link
                    className={cn(
                      "focus-ring flex min-w-0 flex-1 items-center gap-3 rounded-lg py-2 pr-11 pl-2.5 text-sm transition-colors duration-(--duration-fast) hover:bg-accent/60",
                      active === row.id && "bg-accent/60",
                    )}
                    data-row={row.id}
                    href={invoicePath(row.id)}
                    onFocus={() => setActive(row.id)}
                    onKeyDown={(e) => onRowKey(e, row)}
                  >
                    <span className="w-24 shrink-0 truncate font-mono text-xs tabular-nums" title={row.number || undefined}>
                      {row.number || "—"}
                    </span>
                    <span className="min-w-0 flex-1 truncate" title={row.member}>
                      {row.member || "No member"}
                    </span>
                    {row.kind === "credit" && <span className="shrink-0 text-muted-foreground text-xs max-sm:hidden">Credit note</span>}
                    {row.version > 1 && <span className="shrink-0 font-mono text-2xs text-muted-foreground max-sm:hidden">v{row.version}</span>}
                    <span className="flex w-28 shrink-0 items-center justify-end gap-1 text-muted-foreground text-xs tabular-nums max-md:hidden">
                      {row.status.kind === "scheduled" && <CalendarClockIcon className="size-3.5" />}
                      {row.status.kind === "sent" && row.status.viewed && <EyeIcon className="size-3.5" />}
                      {when}
                    </span>
                    <StatusPill className="w-20 shrink-0 justify-center max-sm:hidden" tone={tone}>
                      {label}
                    </StatusPill>
                    <span className="min-w-24 shrink-0 text-right tabular-nums">{money(row.currency, row.total)}</span>
                  </Link>
                  <Menu>
                    <MenuTrigger
                      render={
                        <Button
                          aria-label={`More for ${row.number || "this draft"}`}
                          className="absolute right-1.5 opacity-0 transition-opacity duration-(--duration-fast) group-focus-within:opacity-100 group-hover:opacity-100 data-popup-open:opacity-100 pointer-coarse:opacity-100"
                          size="icon-sm"
                          variant="ghost"
                        />
                      }
                    >
                      <EllipsisIcon className="size-3.5" />
                    </MenuTrigger>
                    <MenuContent align="end" className="w-48">
                      <MenuItem onSelect={() => router.push(invoicePath(row.id))}>
                        <PencilIcon />
                        {row.status.kind === "sent" ? "Open" : "Edit"}
                      </MenuItem>
                      {row.kind === "invoice" && (
                        <MenuItem onSelect={() => duplicate(row)}>
                          <CopyIcon />
                          <span className="flex-1">Duplicate</span>
                          <Kbd>C</Kbd>
                        </MenuItem>
                      )}
                      {row.status.kind === "draft" && (
                        <>
                          <MenuSeparator />
                          <MenuItem data-destructive="" onSelect={() => discard(row)}>
                            <Trash2Icon />
                            <span className="flex-1">Discard</span>
                            <Kbd>⌫</Kbd>
                          </MenuItem>
                        </>
                      )}
                    </MenuContent>
                  </Menu>
                </li>
              );
            })}
          </ul>
        </ContentSwap>
      )}
    </div>
  );
}
