"use client";

import * as React from "react";
import type { PeekPanelSize } from "@/components/base/peek-panel";
import { createMockStore } from "@/lib/mock/store";

/**
 * How big each area's detail sheet was left (side, half or full), so it
 * opens the same next time. One size per area, kept in the browser.
 */
const store = createMockStore<Record<string, PeekPanelSize>>("peek-size", () => ({}));
const SIZES = new Set<PeekPanelSize>(["side", "half", "full"]);

export const peekSize = {
  get(area: string): PeekPanelSize {
    const size = store.read()[area];
    return size && SIZES.has(size) ? size : "side";
  },
  set(area: string, size: PeekPanelSize) {
    if (SIZES.has(size)) store.update((all) => ({ ...all, [area]: size }));
  },
};

/** The props a list's sheet takes to open at the size it was left at. */
export function usePeekSize(area: string) {
  const [initialPeekSize] = React.useState(() => peekSize.get(area));
  const onPeekSizeChange = React.useCallback((size: PeekPanelSize) => peekSize.set(area, size), [area]);
  return { initialPeekSize, onPeekSizeChange };
}
