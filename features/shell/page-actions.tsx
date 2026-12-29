"use client";

import * as React from "react";
import { createPortal } from "react-dom";

/**
 * The top bar's spot for a page's own actions, beside search. A page with
 * nothing else to put in a row of its own (only an Invite, say) renders
 * its button through `PageActions` instead of spending a full-width bar on it.
 */
const SlotContext = React.createContext<HTMLElement | null>(null);

export function PageActionsProvider({ slot, children }: { slot: HTMLElement | null; children: React.ReactNode }) {
  return <SlotContext.Provider value={slot}>{children}</SlotContext.Provider>;
}

/** Puts its children in the top bar while the page shows. */
export function PageActions({ children }: { children: React.ReactNode }) {
  const slot = React.useContext(SlotContext);
  return slot ? createPortal(children, slot) : null;
}
