"use client";

import * as React from "react";

export type Resource<T> = { status: "loading" } | { status: "ready"; data: T } | { status: "error"; error: Error };

/**
 * Loads data from a feature service on the client and tracks its state.
 * `load` must be stable (a module-level function or a `useCallback`).
 */
export function useResource<T>(load: () => Promise<T>): Resource<T> & { reload: () => void } {
  const [state, setState] = React.useState<Resource<T>>({ status: "loading" });
  const live = React.useRef(true);
  const run = React.useCallback(() => {
    load().then(
      (data) => live.current && setState({ data, status: "ready" }),
      (error: unknown) => live.current && setState({ error: error instanceof Error ? error : new Error(String(error)), status: "error" }),
    );
  }, [load]);
  React.useEffect(() => {
    live.current = true;
    run();
    return () => {
      live.current = false;
    };
  }, [run]);
  const reload = React.useCallback(() => {
    setState({ status: "loading" });
    run();
  }, [run]);
  return { ...state, reload };
}
