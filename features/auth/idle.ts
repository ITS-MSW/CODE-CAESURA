"use client";

import * as React from "react";

/** How long the app may sit untouched before it asks for the password again. */
export const IDLE_LIMIT_MS = 15 * 60_000;

// Shared by every tab, so working in one keeps the others open too.
const KEY = "caesura:active";
const WRITE_EVERY_MS = 5_000;
const CHECK_EVERY_MS = 15_000;
const EVENTS = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"] as const;

const lastActive = () => Number(window.localStorage.getItem(KEY)) || 0;

/** Counts now as activity, for a fresh sign-in or an unlock. */
export function markActive() {
  if (typeof window !== "undefined") window.localStorage.setItem(KEY, String(Date.now()));
}

/**
 * Calls `onIdle` once nobody has touched any tab of the app for `limitMs`,
 * checked every few seconds and as soon as the tab is shown again, so a
 * laptop opened the next morning asks at once.
 */
export function useIdle(onIdle: () => void, { limitMs = IDLE_LIMIT_MS, off = false } = {}) {
  const fire = React.useEffectEvent(onIdle);
  React.useEffect(() => {
    if (off) return;
    if (!lastActive()) markActive();
    let wrote = 0;
    const touch = () => {
      const now = Date.now();
      if (now - wrote < WRITE_EVERY_MS) return;
      wrote = now;
      window.localStorage.setItem(KEY, String(now));
    };
    const check = () => {
      if (document.visibilityState === "visible" && Date.now() - lastActive() > limitMs) fire();
    };
    check();
    for (const name of EVENTS) window.addEventListener(name, touch, { passive: true });
    document.addEventListener("visibilitychange", check);
    const id = setInterval(check, CHECK_EVERY_MS);
    return () => {
      for (const name of EVENTS) window.removeEventListener(name, touch);
      document.removeEventListener("visibilitychange", check);
      clearInterval(id);
    };
  }, [limitMs, off]);
}
