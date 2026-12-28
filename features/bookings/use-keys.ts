"use client";

import * as React from "react";
import { isTypingTarget } from "@/hooks/use-theme-hotkey";

/**
 * Single-letter shortcuts for one screen. Skipped while typing, with a
 * modifier held, while `off` (a dialog of the screen is open), and right
 * after G, so the app frame's G-then-letter jumps keep their letters.
 */
export function useKeys(keys: Partial<Record<string, () => void>>, off = false) {
  const lastG = React.useRef(0);
  const onKey = React.useEffectEvent((e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || isTypingTarget(e.target)) return;
    const k = e.key.toLowerCase();
    if (k === "g") {
      lastG.current = e.timeStamp;
      return;
    }
    if (off || e.timeStamp - lastG.current < 1200 || document.querySelector("[role=dialog], [role=alertdialog]")) return;
    const run = keys[k];
    if (!run) return;
    e.preventDefault();
    run();
  });
  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);
}
