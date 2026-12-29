"use client";

import * as React from "react";
import type { SidebarEditorGroup, SidebarEditorItem, SidebarIcon, SidebarLayout } from "@/components/blocks/sidebar-editor";
import { modules } from "@/features/modules";
import type { AppModule } from "@/features/types";
import { createMockStore, latency } from "@/lib/mock/store";

/** The group of modules that sit above every heading, like Dashboard. It shows a heading only once renamed. */
export const TOP_GROUP = "top";
const TOP_LABEL = "Home";
/** Always in the sidebar: hiding it would hide the way back here. */
const LOCKED = new Set(["settings"]);
/** Module ids the editor has an icon for. */
const ICONS = new Set<string>(["automations", "bookings", "clients", "contracts", "dashboard", "finance", "home", "inbox", "invoices", "leads", "mail", "members", "network", "settings", "spaces", "support", "work"] satisfies SidebarIcon[]);

const groupId = (m: AppModule) => (m.group ? m.group.toLowerCase().replace(/[^a-z0-9]+/g, "-") : TOP_GROUP);

/** The sidebar's headings, in the order they first appear in `features/modules.ts`. */
export const sidebarGroups: SidebarEditorGroup[] = [...new Map(modules.map((m) => [groupId(m), m.group ?? TOP_LABEL])).entries()].map(([id, label]) => ({ id, label }));

/** Every module as the editor lists it, in its default place. */
export const sidebarItems: SidebarEditorItem[] = modules.map((m) => ({
  group: groupId(m),
  icon: ICONS.has(m.id) ? (m.id as SidebarIcon) : undefined,
  id: m.id,
  label: m.label,
  locked: LOCKED.has(m.id) || undefined,
}));

/** Saved layouts by workspace id; a workspace without one shows the default. */
type Layouts = Record<string, SidebarLayout>;
const store = createMockStore<Layouts>("sidebar-layout", () => ({}));
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export interface SidebarService {
  /** The workspace's saved layout, or null when it still has the default. */
  layout(workspace: string): Promise<SidebarLayout | null>;
  /** Keeps the layout; the sidebar follows at once. */
  save(workspace: string, layout: SidebarLayout): Promise<void>;
}

export const sidebarService: SidebarService = {
  async layout(workspace) {
    await latency();
    return store.read()[workspace] ?? null;
  },
  async save(workspace, layout) {
    await latency();
    store.update((all) => ({ ...all, [workspace]: layout }));
    for (const listener of listeners) listener();
  },
};

/** The signed-in workspace's saved layout, live: a save re-renders the sidebar. */
export function useSidebarLayout(workspace: string | undefined): SidebarLayout | undefined {
  return React.useSyncExternalStore(
    subscribe,
    () => (workspace ? store.read()[workspace] : undefined),
    () => undefined,
  );
}

export interface SidebarSection {
  id: string;
  /** Empty for the top group until it's renamed. */
  label: string;
  modules: AppModule[];
}

/**
 * The modules the sidebar shows, in the saved order under the saved
 * headings, hidden ones left out. Modules added since the save join their
 * default group at the end; ids that are gone are skipped. Hidden modules
 * still open by address, ⌘K and their G key.
 */
export function arrange(layout: SidebarLayout | undefined): SidebarSection[] {
  const byId = new Map(modules.map((m) => [m.id, m]));
  const hidden = new Set(layout?.hidden.filter((id) => !LOCKED.has(id)));
  const placed = new Set<string>();
  const order = new Map(sidebarGroups.map((g) => [g.id, [] as AppModule[]]));
  for (const g of sidebarGroups) {
    for (const id of layout?.order[g.id] ?? []) {
      const m = byId.get(id);
      if (!m || placed.has(id)) continue;
      placed.add(id);
      order.get(g.id)?.push(m);
    }
  }
  for (const m of modules) if (!placed.has(m.id)) order.get(groupId(m))?.push(m);
  return sidebarGroups
    .map((g) => {
      const saved = layout?.groupLabels[g.id]?.trim();
      const label = g.id === TOP_GROUP ? (saved && saved !== TOP_LABEL ? saved : "") : saved || g.label;
      return { id: g.id, label, modules: (order.get(g.id) ?? []).filter((m) => !hidden.has(m.id)) };
    })
    .filter((s) => s.modules.length > 0);
}
