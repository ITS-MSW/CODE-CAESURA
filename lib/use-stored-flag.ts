"use client";

import * as React from "react";

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** A boolean kept in localStorage, false on the server and until read. */
export function useStoredFlag(key: string): [boolean, (next: boolean | ((current: boolean) => boolean)) => void] {
  const read = React.useCallback(() => window.localStorage.getItem(key) === "1", [key]);
  const value = React.useSyncExternalStore(subscribe, read, () => false);
  const set = React.useCallback(
    (next: boolean | ((current: boolean) => boolean)) => {
      const resolved = typeof next === "function" ? next(read()) : next;
      window.localStorage.setItem(key, resolved ? "1" : "0");
      for (const listener of listeners) listener();
    },
    [key, read],
  );
  return [value, set];
}
