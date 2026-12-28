"use client";

import * as React from "react";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandGroupLabel, CommandInput, CommandItem, CommandItemText, CommandList } from "@/components/base/command";
import { GradientAvatar } from "@/components/base/gradient-avatar";
import { PlusIcon, TagIcon } from "@/components/base/icons";

/** One thing the dialog asks for: an owner for some clients, or a tag to add to them. */
export type PickRequest = { kind: "owner"; count: number; current?: string } | { kind: "tag"; count: number };

const NEW = "new:";

/**
 * A quick chooser over the list, the way ⌘K opens: type to narrow, Enter
 * picks. Tags take a new one typed in as well.
 */
export function PickDialog({ request, staff, tags, onPick, onClose }: { request: PickRequest | null; staff: string[]; tags: string[]; onPick: (value: string) => void; onClose: () => void }) {
  const [query, setQuery] = React.useState("");
  const [shown, setShown] = React.useState(request);
  if (request && request !== shown) {
    setShown(request);
    setQuery("");
  }
  const ask = request ?? shown;
  const typed = query.trim().replace(/\s+/g, " ").slice(0, 24);
  const fresh = ask?.kind === "tag" && typed.length > 0 && !tags.some((t) => t.toLowerCase() === typed.toLowerCase());
  const title = ask?.kind === "owner" ? `Owner for ${ask.count === 1 ? "1 client" : `${ask.count} clients`}` : `Tag ${ask?.count === 1 ? "1 client" : `${ask?.count ?? 0} clients`}`;

  const run = (value: string) => {
    onPick(value.startsWith(NEW) ? value.slice(NEW.length) : value);
    onClose();
  };

  return (
    <CommandDialog onOpenChange={(open) => !open && onClose()} open={request !== null} title={title}>
      <Command onAction={run} onQueryChange={setQuery} query={query}>
        <CommandInput aria-label={title} placeholder={ask?.kind === "owner" ? "Owner…" : "Tag…"} />
        <CommandEmpty>{ask?.kind === "tag" ? "Type a tag" : "No one by that name"}</CommandEmpty>
        <CommandList>
          <CommandGroup>
            <CommandGroupLabel>{title}</CommandGroupLabel>
            {ask?.kind === "owner"
              ? staff.map((name) => (
                  <CommandItem key={name} label={name} value={name}>
                    <GradientAvatar className="shrink-0" name={name} size="xs" />
                    <CommandItemText className="min-w-0 flex-1 truncate">{name}</CommandItemText>
                    {ask.current === name && <span className="text-muted-foreground text-xs">Now</span>}
                  </CommandItem>
                ))
              : tags.map((tag) => (
                  <CommandItem key={tag} label={tag} value={tag}>
                    <TagIcon className="size-4 text-muted-foreground" />
                    <CommandItemText className="min-w-0 flex-1 truncate">{tag}</CommandItemText>
                  </CommandItem>
                ))}
            {fresh && (
              // Labelled with what was typed, so the filter always keeps it.
              <CommandItem key="new" label={typed} value={`${NEW}${typed}`}>
                <PlusIcon className="size-4 text-muted-foreground" />
                <CommandItemText className="min-w-0 flex-1 truncate">{`Add “${typed}”`}</CommandItemText>
              </CommandItem>
            )}
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
