"use client";

import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList } from "@/components/base/combobox";
import { GradientAvatar } from "@/components/base/gradient-avatar";
import { cn } from "@/lib/utils";
import type { ClientOption } from "./types";

/** Picks the client a quote or contract is for: type to narrow, Enter picks. */
export function ClientPicker({ clients, value, onChange, disabled, className }: { clients: ClientOption[]; value: string | null; onChange: (id: string) => void; disabled?: boolean; className?: string }) {
  const picked = clients.find((c) => c.id === value);
  return (
    <div className={cn("flex min-w-0 items-center gap-2", className)}>
      <GradientAvatar className={cn("shrink-0 transition-opacity duration-(--duration-fast)", !picked && "opacity-40")} name={picked?.logo ?? "?"} shape="square" size="sm" />
      <Combobox disabled={disabled} onValueChange={(v) => typeof v === "string" && v !== value && onChange(v)} value={value}>
        <ComboboxInput aria-label="Client" className="min-w-0" placeholder="Client…" />
        <ComboboxContent>
          <ComboboxEmpty>No client by that name</ComboboxEmpty>
          <ComboboxList>
            {clients.map((c) => (
              <ComboboxItem key={c.id} label={c.name} value={c.id}>
                <GradientAvatar className="shrink-0" name={c.logo} shape="square" size="xs" />
                <span className="min-w-0 flex-1 truncate">{c.name}</span>
                <span className="shrink-0 text-muted-foreground text-xs">{c.location}</span>
              </ComboboxItem>
            ))}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  );
}
