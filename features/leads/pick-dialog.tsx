"use client";

import * as React from "react";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandGroupLabel, CommandInput, CommandItem, CommandItemText, CommandList } from "@/components/base/command";
import { GradientAvatar } from "@/components/base/gradient-avatar";
import { BanIcon } from "@/components/base/icons";
import { Kbd } from "@/components/base/kbd";
import { STAGE_LABEL, StagePill } from "./lead-columns";
import { type LeadStage, OPEN_STAGES } from "./types";

/** One thing the dialog asks for: an owner, an open stage, or why leads were lost. */
export type PickRequest = { kind: "owner"; count: number; current?: string } | { kind: "stage"; count: number; current?: LeadStage } | { kind: "lost"; count: number; name?: string };

const noun = (n: number) => (n === 1 ? "1 lead" : `${n} leads`);
const titleOf = (ask: PickRequest | null) => {
  if (!ask) return "";
  if (ask.kind === "owner") return `Owner for ${noun(ask.count)}`;
  if (ask.kind === "stage") return `Move ${noun(ask.count)}`;
  return ask.name ? `Why ${ask.name} was lost` : `Why ${noun(ask.count)} were lost`;
};

/**
 * A quick chooser over the list, the way ⌘K opens: type to narrow, Enter
 * picks. Lost takes a reason from the list, 1 to 9 pick one straight
 * away, or the reason typed in.
 */
export function PickDialog({ request, staff, reasons, onPick, onClose }: { request: PickRequest | null; staff: string[]; reasons: string[]; onPick: (value: string) => void; onClose: () => void }) {
  const [query, setQuery] = React.useState("");
  const [shown, setShown] = React.useState(request);
  if (request && request !== shown) {
    setShown(request);
    setQuery("");
  }
  const ask = request ?? shown;
  const title = titleOf(ask);
  const typed = query.trim().replace(/\s+/g, " ").slice(0, 60);
  const fresh = ask?.kind === "lost" && typed.length > 1 && !reasons.some((r) => r.toLowerCase() === typed.toLowerCase());

  const run = (value: string) => {
    onPick(value);
    onClose();
  };
  // With nothing typed yet, a digit picks the reason it stands beside.
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (ask?.kind !== "lost" || query || e.metaKey || e.ctrlKey || e.altKey || !/^[1-9]$/.test(e.key)) return;
    const reason = reasons[Number(e.key) - 1];
    if (!reason) return;
    e.preventDefault();
    run(reason);
  };

  return (
    <CommandDialog onOpenChange={(open) => !open && onClose()} open={request !== null} title={title}>
      <Command onAction={run} onKeyDown={onKeyDown} onQueryChange={setQuery} query={query}>
        <CommandInput aria-label={title} placeholder={ask?.kind === "owner" ? "Owner…" : ask?.kind === "stage" ? "Stage…" : "Reason…"} />
        <CommandEmpty>{ask?.kind === "owner" ? "No one by that name" : "Nothing matches"}</CommandEmpty>
        <CommandList>
          <CommandGroup>
            <CommandGroupLabel>{title}</CommandGroupLabel>
            {ask?.kind === "owner" &&
              staff.map((name) => (
                <CommandItem key={name} label={name} value={name}>
                  <GradientAvatar className="shrink-0" name={name} size="xs" />
                  <CommandItemText className="min-w-0 flex-1 truncate">{name}</CommandItemText>
                  {ask.current === name && <span className="text-muted-foreground text-xs">Now</span>}
                </CommandItem>
              ))}
            {ask?.kind === "stage" &&
              OPEN_STAGES.map((stage) => (
                <CommandItem key={stage} label={STAGE_LABEL[stage]} value={stage}>
                  <StagePill stage={stage} />
                  <span className="flex-1" />
                  {ask.current === stage && <span className="text-muted-foreground text-xs">Now</span>}
                </CommandItem>
              ))}
            {ask?.kind === "lost" &&
              reasons.map((reason, i) => (
                <CommandItem key={reason} label={reason} value={reason}>
                  <BanIcon className="size-4 text-muted-foreground" />
                  <CommandItemText className="min-w-0 flex-1 truncate">{reason}</CommandItemText>
                  {i < 9 && <Kbd className="max-sm:hidden">{i + 1}</Kbd>}
                </CommandItem>
              ))}
            {fresh && (
              // Labelled with what was typed, so the filter always keeps it.
              <CommandItem key="typed" label={typed} value={typed}>
                <BanIcon className="size-4 text-muted-foreground" />
                <CommandItemText className="min-w-0 flex-1 truncate">{`“${typed}”`}</CommandItemText>
              </CommandItem>
            )}
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
