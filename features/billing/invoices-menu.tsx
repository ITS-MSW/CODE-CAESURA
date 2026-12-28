"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/base/button";
import { FileTextIcon } from "@/components/base/icons";
import { Menu, MenuContent, MenuGroup, MenuGroupLabel, MenuItem, MenuSeparator, MenuTrigger } from "@/components/base/menu";
import { StatusDot, type StatusTone } from "@/components/base/status-pill";
import { useResource } from "@/lib/use-resource";
import { billingService, type InvoiceSummary } from "./service";

const SENT_SHOWN = 5;
const GROUPS: { kind: InvoiceSummary["status"]["kind"]; label: string; tone: StatusTone }[] = [
  { kind: "draft", label: "Drafts", tone: "gray" },
  { kind: "scheduled", label: "Scheduled", tone: "blue" },
  { kind: "sent", label: "Sent", tone: "green" },
];

const load = () => billingService.invoices();
const money = (currency: string, n: number) => new Intl.NumberFormat("en-IE", { currency, minimumFractionDigits: 2, style: "currency" }).format(n).replace("-", "−");

/**
 * Invoices kept from the editor, to open again: drafts and scheduled ones
 * first, then the last few sent, which open read-only and can be corrected.
 * Hidden until there is one.
 */
export function InvoicesMenu() {
  const router = useRouter();
  const kept = useResource(load);
  if (kept.status !== "ready" || !kept.data.length) return null;
  const open = kept.data.filter((k) => k.status.kind !== "sent").length;
  const groups = GROUPS.map((g) => {
    const rows = kept.data.filter((k) => k.status.kind === g.kind);
    return { ...g, rows: g.kind === "sent" ? rows.slice(0, SENT_SHOWN) : rows };
  }).filter((g) => g.rows.length);

  return (
    <Menu>
      <MenuTrigger render={<Button aria-label={open ? `Invoices, ${open} not sent` : "Invoices"} size="sm" variant="ghost" />}>
        <FileTextIcon className="size-3.5" />
        <span className="max-sm:hidden">Invoices</span>
        {open > 0 && <span className="text-muted-foreground tabular-nums">{open}</span>}
      </MenuTrigger>
      <MenuContent align="end" className="w-80">
        {groups.map((g, i) => (
          <MenuGroup key={g.kind}>
            {i > 0 && <MenuSeparator />}
            <MenuGroupLabel>{g.label}</MenuGroupLabel>
            {g.rows.map((k) => (
              <MenuItem key={k.id} onSelect={() => router.push(`/billing/invoices/${encodeURIComponent(k.id)}`)}>
                <StatusDot tone={g.tone} />
                <span className="shrink-0 font-mono text-xs tabular-nums">{k.number || "—"}</span>
                <span className="min-w-0 flex-1 truncate text-muted-foreground" title={k.member}>
                  {k.member}
                </span>
                <span className="shrink-0 tabular-nums">{money(k.currency, k.total)}</span>
              </MenuItem>
            ))}
          </MenuGroup>
        ))}
      </MenuContent>
    </Menu>
  );
}
