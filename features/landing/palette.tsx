"use client";

import { useRouter } from "next/navigation";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandGroupLabel, CommandInput, CommandItem, CommandItemText, CommandList } from "@/components/base/command";
import { ArrowRightIcon, ClockIcon, MoonIcon, TagIcon } from "@/components/base/icons";
import { useToggleTheme } from "@/components/providers/theme-provider";
import { goTo, HOURS } from "./hours";

const MORE = [
  { id: "switchboard", label: "Modules" },
  { id: "hood", label: "Under the hood" },
  { id: "price", label: "Pricing" },
  { id: "questions", label: "Questions" },
];

/** ⌘K on the page: jump to an hour or a section, switch the theme, open the demo. */
export function Palette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const toggle = useToggleTheme();
  const run = (value: string) => {
    onOpenChange(false);
    if (value === "demo") router.push("/dashboard");
    else if (value === "theme") toggle();
    // After the dialog has handed focus back, so it doesn't pull the page to where it was opened.
    else requestAnimationFrame(() => goTo(value));
  };
  return (
    <CommandDialog onOpenChange={onOpenChange} open={open} title="Jump to">
      <Command onAction={run}>
        <CommandInput aria-label="Jump to" placeholder="Jump to…" />
        <CommandEmpty>Nothing matches that.</CommandEmpty>
        <CommandList>
          <CommandGroup>
            <CommandGroupLabel>The day</CommandGroupLabel>
            {HOURS.map((h) => (
              <CommandItem key={h.id} keywords={[h.at]} label={h.name} value={h.id}>
                <ClockIcon className="size-4 text-muted-foreground" />
                <CommandItemText className="flex-1">{h.name}</CommandItemText>
                <span className="font-mono text-muted-foreground text-xs tabular-nums">{h.at}</span>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup>
            <CommandGroupLabel>The template</CommandGroupLabel>
            {MORE.map((m) => (
              <CommandItem key={m.id} label={m.label} value={m.id}>
                <TagIcon className="size-4 text-muted-foreground" />
                <CommandItemText>{m.label}</CommandItemText>
              </CommandItem>
            ))}
            <CommandItem label="Switch light or dark" value="theme">
              <MoonIcon className="size-4 text-muted-foreground" />
              <CommandItemText>Switch light or dark</CommandItemText>
            </CommandItem>
            <CommandItem label="Open the demo" value="demo">
              <ArrowRightIcon className="size-4 text-muted-foreground" />
              <CommandItemText>Open the demo</CommandItemText>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
