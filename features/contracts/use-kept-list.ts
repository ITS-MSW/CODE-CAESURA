"use client";

import * as React from "react";
import type { DataViewProps, DataViewSavedView, DataViewState } from "@/components/blocks/data-view";
import type { ListMemory } from "./types";

/** How long a list rests before where it was left is kept, so a run of filter clicks saves once. */
const KEEP_AFTER_MS = 600;

type Kept = Pick<DataViewProps<unknown>, "initialState" | "initialViewId" | "initialViews" | "onStateChange" | "onViewChange" | "onViewsChange">;

/**
 * Hands a Data View the views and state it was left with, and keeps
 * every change through the service: saved views as they change, the open
 * view and its filters, sort, columns and layout once they settle.
 */
export function useKeptList({ memory, views, saveViews, remember, save }: { memory: ListMemory | null; views: DataViewSavedView[]; saveViews: (views: DataViewSavedView[]) => Promise<void>; remember: (memory: ListMemory) => Promise<void>; save: (run: () => Promise<unknown>) => void }): Kept {
  const [initial] = React.useState(() => ({ state: memory?.state, viewId: memory?.viewId, views }));
  const last = React.useRef<{ viewId: string; state: DataViewState | null }>({ state: memory?.state ?? null, viewId: memory?.viewId ?? "all" });
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  React.useEffect(() => () => clearTimeout(timer.current), []);
  const keep = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const { viewId, state } = last.current;
      if (state) save(() => remember({ state, viewId }));
    }, KEEP_AFTER_MS);
  };
  return {
    initialState: initial.state,
    initialViewId: initial.viewId,
    initialViews: initial.views,
    onStateChange: (state) => {
      last.current = { ...last.current, state };
      keep();
    },
    onViewChange: (viewId) => {
      last.current = { ...last.current, viewId };
      keep();
    },
    onViewsChange: (next) => save(() => saveViews(next)),
  };
}

/** Sums a figure by week over the last six weeks, oldest first, for a headline's sparkline. */
export function weekly<T>(rows: readonly T[], today: string, dayOf: (row: T) => string | null, valueOf: (row: T) => number) {
  const end = Date.parse(`${today}T00:00:00Z`);
  const weeks = Array.from({ length: 6 }, () => 0);
  for (const row of rows) {
    const day = dayOf(row);
    if (!day) continue;
    const back = Math.floor((end - Date.parse(`${day}T00:00:00Z`)) / (7 * 86_400_000));
    if (back >= 0 && back < 6) weeks[5 - back] = (weeks[5 - back] ?? 0) + valueOf(row);
  }
  return weeks;
}
