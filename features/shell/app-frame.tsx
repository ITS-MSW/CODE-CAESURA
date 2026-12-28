"use client";

import { motion, useReducedMotion } from "motion/react";
import { usePathname, useRouter } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/base/button";
import { ChevronsUpDownIcon, LogOutIcon, MenuIcon, MoonIcon, PinIcon, RotateCcwIcon, SearchIcon } from "@/components/base/icons";
import { Kbd, KbdGroup } from "@/components/base/kbd";
import { Menu, MenuContent, MenuGroup, MenuGroupLabel, MenuItem, MenuItemIcon, MenuSeparator, MenuTrigger } from "@/components/base/menu";
import { useToggleTheme } from "@/components/providers/theme-provider";
import { isTypingTarget } from "@/hooks/use-theme-hotkey";
import { useSession } from "@/features/auth/session";
import { modules } from "@/features/modules";
import { resetAllMocks } from "@/lib/mock/store";
import { useStoredFlag } from "@/lib/use-stored-flag";
import { cn } from "@/lib/utils";
import { CommandPalette } from "./command-palette";
import { InboxButton, useInbox } from "./inbox";
import { places, usePlaces } from "./places";
import { ModuleNav, PlaceLists } from "./sidebar";
import { useCurrentPlace } from "./use-current-place";


/**
 * The signed-in frame: a sidebar built from `features/modules.ts` that
 * folds to a rail with ⌘B, a top bar with ⌘K, and G-then-letter jumps.
 * On small screens the sidebar opens over the page from the menu button.
 */
export function AppFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const reduce = useReducedMotion();
  const { state, signOut } = useSession();
  const toggleTheme = useToggleTheme();
  const [rail, setRail] = useStoredFlag("caesura:rail");
  const [drawer, setDrawer] = React.useState(false);
  const [palette, setPalette] = React.useState(false);
  const inbox = useInbox();
  const current = modules.find((m) => pathname === m.href || pathname.startsWith(`${m.href}/`));
  // Opening a record puts it at the top of Recent.
  const place = useCurrentPlace();
  const { pinned } = usePlaces();
  const isPinned = !!place && pinned.some((p) => p.href === place.href);
  const canPin = !!place && place.href !== current?.href;
  const togglePin = () => {
    if (!place) return;
    if (isPinned) places.unpin(place.href);
    else places.pin(place);
  };


  const onKey = React.useEffectEvent((e: KeyboardEvent) => {
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === "k") {
      e.preventDefault();
      setPalette((o) => !o);
    } else if (mod && e.key.toLowerCase() === "b") {
      e.preventDefault();
      setRail((r) => !r);
    }
  });
  // G, then a module's letter, jumps there.
  const pendingG = React.useRef(0);
  const onJump = React.useEffectEvent((e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target) || palette) return;
    const k = e.key.toLowerCase();
    if (k === "g") {
      pendingG.current = e.timeStamp;
      return;
    }
    if (e.timeStamp - pendingG.current < 1200) {
      const target = modules.find((m) => m.key === k);
      pendingG.current = 0;
      if (target) router.push(target.href);
    }
  });
  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      onKey(e);
      onJump(e);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  if (state.status !== "in") return null;
  const { session } = state;

  const closeDrawer = () => setDrawer(false);
  const sidebar = (compact: boolean) => (
    <div className="scrollbar-none flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto">
      <ModuleNav compact={compact} current={current} onNavigate={closeDrawer} />
      {!compact && <PlaceLists currentHref={place?.href} onNavigate={closeDrawer} />}
    </div>
  );

  const account = (compact: boolean) => (
    <Menu>
      <MenuTrigger
        render={<button className={cn("focus-ring flex h-10 w-full items-center gap-2 rounded-md px-1.5 text-left hover:bg-accent", compact && "justify-center px-0")} type="button" />}
      >
        <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary font-semibold text-primary-foreground text-xs">{session.workspace.name[0]}</span>
        {!compact && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium text-sm">{session.workspace.name}</span>
              <span className="block truncate text-muted-foreground text-xs">{session.user.name}</span>
            </span>
            <ChevronsUpDownIcon className="size-3.5 shrink-0 text-muted-foreground" />
          </>
        )}
      </MenuTrigger>
      <MenuContent className="w-56">
        <MenuGroup>
          <MenuGroupLabel>{session.user.email}</MenuGroupLabel>
          <MenuItem onSelect={toggleTheme}>
            <MenuItemIcon>
              <MoonIcon />
            </MenuItemIcon>
            Switch theme
            <Kbd className="ml-auto">D</Kbd>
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
        <MenuItem onSelect={() => void signOut()}>
          <MenuItemIcon>
            <LogOutIcon />
          </MenuItemIcon>
          Sign out
        </MenuItem>
      </MenuContent>
    </Menu>
  );

  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      <aside
        className={cn(
          "hidden shrink-0 flex-col gap-4 border-r bg-sidebar p-2 transition-[width] duration-(--duration-base) ease-(--ease-out) md:flex",
          rail ? "w-14" : "w-56",
        )}
        data-sidebar
      >
        {account(rail)}
        {sidebar(rail)}
      </aside>

      {drawer && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button aria-label="Close menu" className="absolute inset-0 bg-overlay" onClick={() => setDrawer(false)} type="button" />
          <motion.aside
            animate={{ x: 0 }}
            className="relative flex h-full w-64 flex-col gap-4 border-r bg-sidebar p-2"
            data-sidebar
            initial={reduce ? false : { x: "-100%" }}
            transition={{ duration: 0.28, ease: [0.32, 0.72, 0, 1] }}
          >
            {account(false)}
            {sidebar(false)}
          </motion.aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center gap-2 border-b px-3">
          <Button aria-label="Open menu" className="md:hidden" onClick={() => setDrawer(true)} size="icon" variant="ghost">
            <MenuIcon />
          </Button>
          <h1 className="min-w-0 truncate font-semibold text-sm">{current?.label}</h1>
          <span className="flex-1">
            {canPin && place && (
              <Button aria-label={`${isPinned ? "Unpin" : "Pin"} ${place.title}`} aria-pressed={isPinned} className="text-muted-foreground" onClick={togglePin} size="icon-xs" title={`${isPinned ? "Unpin" : "Pin"} ${place.title}`} variant="ghost">
                <PinIcon className={cn("size-3.5", isPinned && "text-foreground")} variant={isPinned ? "fill" : "stroke"} />
              </Button>
            )}
          </span>
          <button
            aria-keyshortcuts="Meta+K Control+K"
            className="focus-ring flex h-7 w-52 cursor-pointer items-center gap-2 rounded-md border bg-sunken px-2 text-muted-foreground text-sm transition-colors duration-(--duration-fast) hover:text-foreground max-sm:w-7 max-sm:justify-center max-sm:px-0"
            onClick={() => setPalette(true)}
            type="button"
          >
            <SearchIcon className="size-3.5 shrink-0" />
            <span className="flex-1 text-start max-sm:hidden">Jump to…</span>
            <KbdGroup className="max-sm:hidden">
              <Kbd>⌘</Kbd>
              <Kbd>K</Kbd>
            </KbdGroup>
          </button>
          <InboxButton inbox={inbox} workspace={session.workspace.id} />
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
      </div>

      <CommandPalette onOpenChange={setPalette} onSignOut={() => void signOut()} onToggleRail={() => setRail((r) => !r)} onToggleTheme={toggleTheme} open={palette} />
    </div>
  );
}
