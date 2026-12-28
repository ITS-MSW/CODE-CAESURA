"use client";

import * as React from "react";

/**
 * Library screens name what they add from counters that start over each
 * time they mount (`new-0`, `up-1-0`), so a stored one could meet a fresh
 * one with the same name. The work area keeps each under an id of its
 * own instead; this maps a screen's name to the kept id while it's mounted.
 */
export function useKeptIds(prefix: string) {
  const map = React.useRef(new Map<string, string>());
  return React.useMemo(
    () => ({
      /** A new kept id for a name the screen just gave out. */
      keep: (local: string) => {
        const id = `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
        map.current.set(local, id);
        return id;
      },
      /** The kept id behind a screen's name, or the name itself when it was stored already. */
      of: (local: string) => map.current.get(local) ?? local,
      /** Every name the screen gave out this time, with its kept id. */
      entries: () => [...map.current],
    }),
    [prefix],
  );
}
