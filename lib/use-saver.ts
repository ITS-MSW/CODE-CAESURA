"use client";

import * as React from "react";
import { toast } from "@/components/base/toast";

/**
 * Sends changes the screen already shows to the service, one after another
 * so an undo never lands before the change it undoes. When the service
 * refuses one, the reason shows as a toast, `reload` brings the screen
 * back to what is stored, and changes queued behind it are dropped, since
 * they were made on top of it.
 */
export function useSaver(reload: () => void) {
  const queue = React.useRef<Promise<unknown>>(Promise.resolve());
  const round = React.useRef(0);
  return React.useCallback(
    (run: () => Promise<unknown>) => {
      const mine = round.current;
      queue.current = queue.current.then(async () => {
        if (mine !== round.current) return;
        try {
          await run();
        } catch (error) {
          round.current++;
          toast.error(error instanceof Error ? error.message : "That change didn't save");
          reload();
        }
      });
    },
    [reload],
  );
}

/** Sets or clears one query param in place, keeping the rest of the address. */
export function setParam(name: string, value: string | null) {
  const url = new URL(window.location.href);
  if (value === null) url.searchParams.delete(name);
  else url.searchParams.set(name, value);
  if (url.href !== window.location.href) window.history.replaceState(null, "", url);
}

/**
 * The same queue as `useSaver`, shaped for screen callbacks:
 * `onTagsChange={save((tags) => service.retag(id, tags))}`.
 */
export function useSave(reload: () => void) {
  const run = useSaver(reload);
  return React.useCallback(<A extends unknown[]>(call: (...args: A) => Promise<unknown>) => (...args: A) => run(() => call(...args)), [run]);
}
