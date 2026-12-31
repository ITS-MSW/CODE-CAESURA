"use client";

import { ChevronsUpDownIcon, KeyRoundIcon, LogOutIcon, MoonIcon, RotateCcwIcon } from "@/components/base/icons";
import { ContentSwap } from "@/components/base/content-swap";
import { Kbd } from "@/components/base/kbd";
import { Menu, MenuContent, MenuGroup, MenuGroupLabel, MenuItem, MenuItemIcon, MenuRadioGroup, MenuRadioItem, MenuSeparator, MenuTrigger } from "@/components/base/menu";
import { toast } from "@/components/base/toast";
import type { Session } from "@/features/auth/types";
import { resetAllMocks } from "@/lib/mock/store";
import { cn } from "@/lib/utils";

interface AccountMenuProps {
  session: Session;
  compact: boolean;
  /** Unread inbox items in a workspace. */
  unreadIn: (workspace: string) => number;
  onSwitch: (workspace: string) => Promise<void>;
  onToggleTheme: () => void;
  onShowShortcuts: () => void;
  onSignOut: () => void;
}

function Tile({ name, current }: { name: string; current?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn("flex shrink-0 items-center justify-center rounded-md font-semibold", current ? "size-7 bg-primary text-primary-foreground text-xs" : "size-5 bg-muted text-2xs text-muted-foreground")}
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

/** The workspace and the person, opening on the workspaces they can switch to and the account's actions. */
export function AccountMenu({ session, compact, unreadIn, onSwitch, onToggleTheme, onShowShortcuts, onSignOut }: AccountMenuProps) {
  const workspaces = session.workspaces ?? [session.workspace];
  const switchTo = async (id: string) => {
    if (id === session.workspace.id) return;
    try {
      await onSwitch(id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "That workspace didn't open.");
    }
  };
  return (
    <Menu>
      <MenuTrigger
        render={
          <button
            aria-label={compact ? `${session.workspace.name}, ${session.user.name}` : undefined}
            className={cn("focus-ring flex h-10 w-full shrink-0 items-center gap-2 rounded-md px-1.5 text-left transition-colors duration-(--duration-fast) hover:bg-accent", compact && "justify-center px-0")}
            type="button"
          />
        }
      >
        <ContentSwap className={cn("flex min-w-0 flex-1 items-center gap-2", compact && "justify-center")} id={session.workspace.id}>
          <Tile current name={session.workspace.name} />
          {!compact && (
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium text-sm">{session.workspace.name}</span>
              <span className="block truncate text-muted-foreground text-xs">{session.user.name}</span>
            </span>
          )}
        </ContentSwap>
        {!compact && <ChevronsUpDownIcon className="size-3.5 shrink-0 text-muted-foreground" />}
      </MenuTrigger>
      <MenuContent className="w-60">
        <MenuGroupLabel className="truncate" title={session.user.email}>
          {session.user.email}
        </MenuGroupLabel>
        {workspaces.length > 1 && (
          <>
            <MenuRadioGroup onValueChange={(id) => void switchTo(String(id))} value={session.workspace.id}>
              {workspaces.map((w) => {
                const unread = w.id === session.workspace.id ? 0 : unreadIn(w.id);
                return (
                  <MenuRadioItem closeOnSelect key={w.id} value={w.id}>
                    <Tile name={w.name} />
                    <span className="min-w-0 flex-1 truncate">{w.name}</span>
                    {unread > 0 && (
                      <span aria-label={`${unread} unread`} className="text-muted-foreground text-xs tabular-nums">
                        {unread}
                      </span>
                    )}
                  </MenuRadioItem>
                );
              })}
            </MenuRadioGroup>
            <MenuSeparator />
          </>
        )}
        <MenuGroup>
          <MenuItem onSelect={onToggleTheme}>
            <MenuItemIcon>
              <MoonIcon />
            </MenuItemIcon>
            Switch theme
            <Kbd className="ml-auto">D</Kbd>
          </MenuItem>
          <MenuItem onSelect={onShowShortcuts}>
            <MenuItemIcon>
              <KeyRoundIcon />
            </MenuItemIcon>
            Keyboard shortcuts
            <Kbd className="ml-auto">?</Kbd>
          </MenuItem>
          <MenuItem
            onSelect={() => {
              resetAllMocks();
              window.location.reload();
            }}
          >
            <MenuItemIcon>
              <RotateCcwIcon />
            </MenuItemIcon>
            Reset demo data
          </MenuItem>
        </MenuGroup>
        <MenuSeparator />
        <MenuItem onSelect={onSignOut}>
          <MenuItemIcon>
            <LogOutIcon />
          </MenuItemIcon>
          Sign out
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}
