"use client";

import * as React from "react";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandGroupLabel, CommandInput, CommandItem, CommandItemText, CommandList } from "@/components/base/command";
import { GradientAvatar } from "@/components/base/gradient-avatar";

/** Who should own some quotes or contracts. */
export interface OwnerRequest {
  count: number;
  noun: { one: string; other: string };
  current?: string;
}

/** A quick chooser over the team, the way ⌘K opens: type to narrow, Enter picks. */
export function OwnerDialog({ request, staff, onPick, onClose }: { request: OwnerRequest | null; staff: string[]; onPick: (owner: string) => void; onClose: () => void }) {
  const [query, setQuery] = React.useState("");
  const [shown, setShown] = React.useState(request);
  if (request && request !== shown) {
    setShown(request);
    setQuery("");
  }
  const ask = request ?? shown;
  const title = `Owner for ${ask?.count === 1 ? `1 ${ask.noun.one}` : `${ask?.count ?? 0} ${ask?.noun.other ?? ""}`}`;
  return (
    <CommandDialog onOpenChange={(open) => !open && onClose()} open={request !== null} title={title}>
      <Command
        onAction={(value) => {
          onPick(value);
          onClose();
        }}
        onQueryChange={setQuery}
        query={query}
      >
        <CommandInput aria-label={title} placeholder="Owner…" />
        <CommandEmpty>No one by that name</CommandEmpty>
        <CommandList>
          <CommandGroup>
            <CommandGroupLabel>{title}</CommandGroupLabel>
            {staff.map((name) => (
              <CommandItem key={name} label={name} value={name}>
                <GradientAvatar className="shrink-0" name={name} size="xs" />
                <CommandItemText className="min-w-0 flex-1 truncate">{name}</CommandItemText>
                {ask?.current === name && <span className="text-muted-foreground text-xs">Now</span>}
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
