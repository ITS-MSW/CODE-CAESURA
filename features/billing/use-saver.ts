"use client";

import * as React from "react";
import { toast } from "@/components/base/toast";

/**
 * Sends a change the screen already shows to the service, without waiting.
 * When the service refuses it, the reason shows as a toast and `reload`
 * brings the screen back to what is stored.
 */
export function useSaver(reload: () => void) {
  return React.useCallback(
    (call: Promise<unknown>) => {
      call.catch((error: unknown) => {
        toast.error(error instanceof Error ? error.message : "That change didn't save");
        reload();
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
