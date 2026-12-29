"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

/**
 * The top bar's spots for a page's own controls: its views beside the
 * title, its actions beside search. A page puts them there instead of
 * spending a full-width bar on a view switch and a button. On phones the
 * top bar has no room, so `PageBar` falls back to a bar of its own.
 */
interface Slots {
  nav: HTMLElement | null;
  actions: HTMLElement | null;
}
const SlotContext = React.createContext<Slots>({ actions: null, nav: null });

export function PageActionsProvider({ nav, actions, children }: Slots & { children: React.ReactNode }) {
  const value = React.useMemo(() => ({ actions, nav }), [actions, nav]);
  return <SlotContext.Provider value={value}>{children}</SlotContext.Provider>;
}

/** True from 768px wide, after mount (false on the server). */
function useDesktop() {
  return React.useSyncExternalStore(
    (onChange) => {
      const q = window.matchMedia("(min-width: 768px)");
      q.addEventListener("change", onChange);
      return () => q.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(min-width: 768px)").matches,
    () => false,
  );
}

/** Puts its children beside search in the top bar while the page shows, on every width. */
export function PageActions({ children }: { children: React.ReactNode }) {
  const { actions } = React.useContext(SlotContext);
  return actions ? createPortal(children, actions) : null;
}

/**
 * A page's views and actions. From 768px wide they sit in the top bar;
 * below it, in a bar of their own under it. Before the page knows its width
 * (the server's paint) that bar is hidden from 768px up, so nothing jumps.
 */
export function PageBar({ nav, actions, className }: { nav?: React.ReactNode; actions?: React.ReactNode; className?: string }) {
  const slots = React.useContext(SlotContext);
  const desktop = useDesktop();
  if (desktop && slots.nav && slots.actions) {
    return (
      <>
        {nav && createPortal(nav, slots.nav)}
        {actions && createPortal(actions, slots.actions)}
      </>
    );
  }
  return (
    <div className={cn("flex shrink-0 items-center gap-2 border-b px-3 py-2 md:hidden", className)}>
      <div className="scrollbar-none -my-1 flex min-w-0 items-center gap-2 overflow-x-auto overflow-y-hidden py-1">{nav}</div>
      {actions && <div className="ml-auto flex shrink-0 items-center gap-1.5">{actions}</div>}
    </div>
  );
}
