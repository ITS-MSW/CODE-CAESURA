"use client";

import * as React from "react";
import { type Stage, stageFor } from "./geometry";

const subscribe = (onChange: () => void) => {
  window.addEventListener("resize", onChange);
  return () => window.removeEventListener("resize", onChange);
};
/** A string, so the snapshot only changes when the size does. */
const size = () => `${document.documentElement.clientWidth}x${window.innerHeight}`;

/** The viewport's stage. Null on the server and in the first paint. */
export function useStage(): Stage | null {
  const value = React.useSyncExternalStore(subscribe, size, () => "");
  return React.useMemo(() => {
    const [w, h] = value.split("x").map(Number);
    return w && h ? stageFor(w, h) : null;
  }, [value]);
}
