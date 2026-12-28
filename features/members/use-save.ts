"use client";

import * as React from "react";
import { toast } from "@/components/base/toast";

/**
 * Turns service calls into callbacks for a library screen, which has
 * already shown the change. Calls run one after another, so an undo never
 * lands before the change it takes back. When one fails, the error shows
 * once the queue is empty, then `reload` brings back what is stored.
 */
export function useSave(reload: () => void) {
  const queue = React.useRef<Promise<void>>(Promise.resolve());
  const pending = React.useRef(0);
  const failure = React.useRef<string | null>(null);
  return React.useCallback(
    <A extends unknown[]>(call: (...args: A) => Promise<unknown>) =>
      (...args: A) => {
        pending.current++;
        queue.current = queue.current
          .then(() => call(...args))
          .then(
            () => {},
            (error: unknown) => {
              failure.current ??= error instanceof Error ? error.message : "Couldn't save that change.";
            },
          )
          .finally(() => {
            pending.current--;
            if (pending.current || !failure.current) return;
            toast.error(failure.current);
            failure.current = null;
            reload();
          });
      },
    [reload],
  );
}
