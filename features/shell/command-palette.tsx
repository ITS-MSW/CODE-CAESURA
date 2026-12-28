"use client";

import { useRouter } from "next/navigation";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandGroupLabel, CommandInput, CommandItem, CommandList } from "@/components/base/command";
import { LogOutIcon, MoonIcon, PanelsTopLeftIcon } from "@/components/base/icons";
import { Kbd, KbdGroup } from "@/components/base/kbd";
import { modules } from "@/features/modules";

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onToggleTheme: () => void;
  onToggleRail: () => void;
  onSignOut: () => void;
}

const ACTIONS = ["action:theme", "action:rail", "action:sign-out"] as const;

/** ⌘K: jump to any module or run an app action. Opens instantly, no animation. */
export function CommandPalette({ open, onOpenChange, onToggleTheme, onToggleRail, onSignOut }: CommandPaletteProps) {
  const router = useRouter();
  const run = (value: string) => {
    onOpenChange(false);
    if (value === "action:theme") onToggleTheme();
    else if (value === "action:rail") onToggleRail();
    else if (value === "action:sign-out") onSignOut();
    else router.push(value);
  };
  return (
    <CommandDialog onOpenChange={onOpenChange} open={open} title="Jump to">
      <Command onAction={run}>
        <CommandInput aria-label="Jump to" placeholder="Go to a page or run an action…" />
        <CommandEmpty>Nothing matches that.</CommandEmpty>
        <CommandList>
          <CommandGroup>
            <CommandGroupLabel>Go to</CommandGroupLabel>
            {modules.map((m) => (
              <CommandItem key={m.id} keywords={m.keywords} label={m.label} value={m.href}>
                <m.icon className="size-4 text-muted-foreground" />
                <span className="flex-1 truncate">{m.label}</span>
                <KbdGroup>
                  <Kbd>G</Kbd>
                  <Kbd>{m.key.toUpperCase()}</Kbd>
                </KbdGroup>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup>
            <CommandGroupLabel>Actions</CommandGroupLabel>
            <CommandItem label="Switch theme" value={ACTIONS[0]}>
              <MoonIcon className="size-4 text-muted-foreground" />
              <span className="flex-1">Switch theme</span>
              <Kbd>D</Kbd>
            </CommandItem>
            <CommandItem label="Fold the sidebar" value={ACTIONS[1]}>
              <PanelsTopLeftIcon className="size-4 text-muted-foreground" />
              <span className="flex-1">Fold the sidebar</span>
              <KbdGroup>
                <Kbd>⌘</Kbd>
                <Kbd>B</Kbd>
              </KbdGroup>
            </CommandItem>
            <CommandItem keywords={["log out"]} label="Sign out" value={ACTIONS[2]}>
              <LogOutIcon className="size-4 text-muted-foreground" />
              <span className="flex-1">Sign out</span>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
