"use client";

import { AgentQuickAsk } from "@/features/agent/quick-chat";
import { motion, useReducedMotion } from "motion/react";
import { usePathname, useRouter } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/base/button";
import { MenuIcon, PinIcon, SearchIcon } from "@/components/base/icons";
import { Kbd, KbdGroup } from "@/components/base/kbd";
import { toast } from "@/components/base/toast";
import { useToggleTheme } from "@/components/providers/theme-provider";
import { isTypingTarget } from "@/hooks/use-theme-hotkey";
import { useIdle } from "@/features/auth/idle";
import { useSession } from "@/features/auth/session";
import { authService } from "@/features/auth/service";
import { SessionLock } from "@/features/auth/session-lock";
import { modules } from "@/features/modules";
import { useStoredFlag } from "@/lib/use-stored-flag";
import { cn } from "@/lib/utils";
import { AccountMenu } from "./account-menu";
import { CommandPalette } from "./command-palette";
import { InboxButton, useInbox } from "./inbox";
import { PageActionsProvider } from "./page-actions";
import { places, usePlaces } from "./places";
import { Shortcuts } from "./shortcuts";
import { ModuleNav, PlaceLists } from "./sidebar";
import { useCurrentPlace } from "./use-current-place";

/**
 * The signed-in frame: a sidebar built from `features/modules.ts`, with
 * pinned and recent pages, that folds to a rail with ⌘B; a top bar with
 * a pin, ⌘K search and the inbox; G-then-letter jumps and ? for every key.
 * It locks after sitting idle and fades out on sign-out. On small screens
 * the sidebar opens over the page from the menu button.
 */
export function AppFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const reduce = useReducedMotion();
  const { state, signOut, switchWorkspace, lock, unlock } = useSession();
  const toggleTheme = useToggleTheme();
  const [rail, setRail] = useStoredFlag("caesura:rail");
  const [drawer, setDrawer] = React.useState(false);
  const [palette, setPalette] = React.useState(false);
  const [actionSlot, setActionSlot] = React.useState<HTMLDivElement | null>(null);
  const [navSlot, setNavSlot] = React.useState<HTMLDivElement | null>(null);
  const [shortcuts, setShortcuts] = React.useState(false);
  const [leaving, setLeaving] = React.useState(false);
  const inbox = useInbox(state.status === "in" ? state.session.workspace.id : undefined);
  const locked = state.status === "in" && !!state.session.lockedAt;
  useIdle(() => void lock(), { off: state.status !== "in" || locked });
  // Locking closes the sheet, so unlocking doesn't bring it back.
  if (locked && shortcuts) setShortcuts(false);
  // A frame later, so the menu or palette that asked has closed and handed focus back first.
  const openShortcuts = () => requestAnimationFrame(() => setShortcuts(true));
  // Signing out lets the frame fade before sign-in takes its place.
  const leave = () => {
    setLeaving(true);
    setTimeout(() => void signOut(), reduce ? 0 : 200);
  };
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
    if (locked) return;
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
    if (e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target) || palette || locked) return;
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
      <ModuleNav compact={compact} current={current} onNavigate={closeDrawer} workspace={session.workspace.id} />
      {!compact && <PlaceLists currentHref={place?.href} onNavigate={closeDrawer} />}
    </div>
  );

  const account = (compact: boolean) => (
    <AccountMenu compact={compact} onShowShortcuts={openShortcuts} onSignOut={leave} onSwitch={switchWorkspace} onToggleTheme={toggleTheme} session={session} unreadIn={inbox.unreadIn} />
  );

  return (
    <div className={cn("flex h-dvh overflow-hidden bg-background transition-opacity md:bg-sidebar duration-(--duration-base) ease-(--ease-out)", leaving && "pointer-events-none opacity-0")}>
      <aside
        className={cn(
          "hidden shrink-0 flex-col gap-4 bg-sidebar p-2 transition-[width] duration-(--duration-base) ease-(--ease-out) md:flex",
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

      <div className="flex min-w-0 flex-1 flex-col bg-background md:my-1.5 md:mr-1.5 md:overflow-hidden md:rounded-xl md:border md:shadow-xs">
        <header className="flex h-12 shrink-0 items-center gap-2 border-b px-3">
          <Button aria-label="Open menu" className="md:hidden" onClick={() => setDrawer(true)} size="icon" variant="ghost">
            <MenuIcon />
          </Button>
          <h1 className="min-w-0 truncate font-semibold text-sm">{current?.label}</h1>
          <span className="flex shrink-0">
            {canPin && place && (
              <Button aria-label={`${isPinned ? "Unpin" : "Pin"} ${place.title}`} aria-pressed={isPinned} onClick={togglePin} size="icon-xs" title={`${isPinned ? "Unpin" : "Pin"} ${place.title}`} variant="ghost">
                <PinIcon className={cn("size-3.5", isPinned ? "text-foreground" : "text-muted-foreground")} variant={isPinned ? "fill" : "stroke"} />
              </Button>
            )}
          </span>
          {/* A page's views (beside the title) and its actions (beside search); see page-actions.tsx. */}
          <div className="scrollbar-none -my-1 flex min-w-0 flex-1 items-center gap-2 overflow-x-auto overflow-y-hidden py-1 max-md:hidden" ref={setNavSlot} />
          <span className="flex-1 md:hidden" />
          <div className="flex shrink-0 items-center gap-1.5 empty:hidden" ref={setActionSlot} />
          <button
            aria-label="Search or jump to"
            aria-keyshortcuts="Meta+K Control+K"
            className="focus-ring flex h-7 w-52 shrink-0 cursor-pointer items-center gap-2 rounded-md border bg-sunken px-2 text-muted-foreground text-sm transition-colors duration-(--duration-fast) hover:text-foreground max-xl:w-7 max-xl:justify-center max-xl:px-0"
            onClick={() => setPalette(true)}
            type="button"
          >
            <SearchIcon className="size-3.5 shrink-0" />
            <span className="flex-1 text-start max-xl:hidden">Search…</span>
            <KbdGroup className="max-xl:hidden">
              <Kbd>⌘</Kbd>
              <Kbd>K</Kbd>
            </KbdGroup>
          </button>
          <InboxButton inbox={inbox} workspace={session.workspace.id} />
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto">
          <PageActionsProvider actions={actionSlot} nav={navSlot}>
            {children}
          </PageActionsProvider>
        </main>
      </div>

      {!locked && <AgentQuickAsk />}
      {locked ? <SessionLock onSignOut={leave} onUnlock={unlock} prefill={authService.prefill()} session={session} /> : <Shortcuts current={current} onOpenChange={setShortcuts} open={shortcuts} />}
      <CommandPalette
        onOpenChange={setPalette}
        onShowShortcuts={openShortcuts}
        onLock={() => void lock()}
        onSignOut={leave}
        onSwitchWorkspace={(id) => switchWorkspace(id).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "That workspace didn't open."))}
        onTogglePin={canPin ? togglePin : undefined}
        onToggleRail={() => setRail((r) => !r)}
        onToggleTheme={toggleTheme}
        open={palette && !locked}
        pinned={isPinned}
        session={session}
      />
    </div>
  );
}
