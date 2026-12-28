"use client";

import { useRouter } from "next/navigation";
import { Command, CommandDialog, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/base/command";
import { StatusPill, type StatusTone } from "@/components/base/status-pill";
import type { Member } from "./types";

const TONE: Record<Member["status"], StatusTone> = { Active: "green", Ending: "orange", Paused: "gray", Trial: "blue" };

/** Opens a member's profile by name, owner, tag or plan. Instant, like ⌘K. */
export function MemberFinder({ members, open, onOpenChange }: { members: Member[]; open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  return (
    <CommandDialog onOpenChange={onOpenChange} open={open} title="Open a member">
      <Command
        onAction={(id) => {
          onOpenChange(false);
          router.push(`/members/${id}`);
        }}
      >
        <CommandInput aria-label="Open a member" placeholder="Open a member…" />
        <CommandEmpty>No member by that name.</CommandEmpty>
        <CommandList>
          {members
            .toSorted((a, b) => a.name.localeCompare(b.name))
            .map((m) => (
              <CommandItem keywords={[m.owner, m.plan, m.location, ...m.tags]} key={m.id} label={m.name} value={m.id}>
                <span className="grid size-6 shrink-0 place-items-center rounded-md bg-muted font-medium text-xs">{m.name[0]}</span>
                <span className="min-w-0 flex-1 truncate">{m.name}</span>
                <span className="shrink-0 text-muted-foreground text-xs max-sm:hidden">{m.location}</span>
                <StatusPill className="shrink-0" tone={TONE[m.status]}>
                  {m.status}
                </StatusPill>
              </CommandItem>
            ))}
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
